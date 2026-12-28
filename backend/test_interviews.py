import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from fastapi import HTTPException
from pydantic import ValidationError

from interviews import Decision, NextQuestion, Review
from auth_fixtures import configure_auth, session
from main import app
from protection import RequestBudget

ORIGIN = {"origin": "http://localhost:3000"}
START = {"name": "Sam", "jd_text": "Build reliable systems."}
REVIEW = Review(relevance=80, evidence=60, clarity=70, feedback="Show how the change helped.",
                strengths=["Clear explanation"], improvements=["Add a concrete outcome."])


@patch.dict(os.environ, {"GEMINI_API_KEY": "test-only"})
class InterviewTests(unittest.TestCase):
    def setUp(self):
        limit = patch("protection.budget", RequestBudget())
        limit.start()
        self.addCleanup(limit.stop)
        self.api = TestClient(app, base_url="http://localhost:8000", client=("127.0.0.1", 4567))
        configure_auth(self)
        self.api.headers.update({**ORIGIN, **session()})
        start = self.api.post("/interview/start", json=START)
        self.assertEqual(start.status_code, 200)
        data = start.json()
        self.assertIn("Hi Sam", data["transcript"][0]["message"])
        self.path = "/interview/" + data["id"]
        self.assertNotIn("token", data)

    def answer(self, n, msg="I wrote tests."):
        return self.api.post(self.path + "/respond", json={"answer": msg, "question_number": n})

    def test_access_and_validation(self):
        self.assertEqual(self.api.get(self.path + "/summary").status_code, 409)
        other = session(sub="user_B")
        for route in ("/transcript", "/summary"):
            self.assertEqual(self.api.get(self.path + route, headers=other).status_code, 404)
        self.assertEqual(self.api.post(self.path + "/respond", headers=other,
                                       json={"answer": "Hi", "question_number": 1}).status_code, 404)
        self.assertEqual(self.api.get(self.path + "/transcript", headers=session(sid="sess_new")).status_code, 200)
        self.assertEqual(self.api.post("/interview/start", json=START, headers={"origin":"https://other.example"}).status_code, 403)
        self.assertEqual(self.api.post("/interview/start", json={**START, "name":" "}).status_code, 422)
        self.assertEqual(self.answer(1, " ").status_code, 422)
        self.assertEqual(self.answer(2).status_code, 409)
        with self.assertRaises(ValidationError):
            NextQuestion(question="And what? And why?")
        with self.assertRaises(ValidationError):
            Decision(review=REVIEW, question="What next?")

    @patch("interviews.generate")
    def test_retry_and_context(self, ai):
        ai.side_effect = [HTTPException(503, "busy"), NextQuestion(question="How did you test?"),
                          NextQuestion(question="What did you learn?")]
        self.assertEqual(self.answer(1).status_code, 503)
        self.assertEqual(len(self.api.get(self.path + "/transcript").json()["transcript"]), 1)
        self.assertEqual(self.answer(1).status_code, 200)
        self.assertEqual(self.answer(1).status_code, 200)
        self.assertEqual(self.answer(1, "different").status_code, 409)
        self.assertEqual(self.answer(2).status_code, 200)
        self.assertEqual(ai.call_count, 3)
        ctx = ai.call_args.args[1]
        self.assertEqual(len(ctx["conversation"]), 4)
        self.assertEqual(ctx["job_description"], START["jd_text"])

    @patch("interviews.generate")
    def test_completion(self, ai):
        ai.side_effect = [NextQuestion(question="How did you test?")] * 4 + [Decision(review=REVIEW)]
        for n in range(1, 6):
            self.assertEqual(self.answer(n).status_code, 200)
        end = self.api.get(self.path + "/summary")
        self.assertEqual(end.headers["cache-control"], "no-store")
        self.assertEqual(end.json()["average_score"], 70)
        self.assertEqual(len(end.json()["transcript"]), 11)
        self.assertEqual(self.answer(6).status_code, 409)

    @patch("interviews.generate")
    def test_hard_limit(self, ai):
        ai.side_effect = ([NextQuestion(question="How did you test?")] * 4 +
                          [Decision(question="What about reliability?")] * 2 + [REVIEW])
        for n in range(1, 8):
            result = self.answer(n).json()
        self.assertEqual(result["status"], "completed")
        self.assertEqual(len(result["transcript"]), 15)
        self.assertEqual(ai.call_count, 7)
