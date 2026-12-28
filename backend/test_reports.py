import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import HTTPException
from pydantic import ValidationError

from reports import CheckedDrafts, Review, Screening, analyze_resume, check_numbers


class ScreeningTests(unittest.TestCase):
    def setUp(self):
        self.report = Screening(
            overall_score=73, feedback="Check the job requirements.", strengths=["Python"],
            missing_keywords=["Python", "SQL", "sql", "Docker", "Java"],
            red_flags=["Missing SQL", "Missing Docker", "No scope"],
            experience="Proposed wording", to_confirm=[],
            simulation=[Review(section="Work", ats="SQL absent", hiring_manager="No scope", rewrite="Draft")],
            revised_resume="Proposed wording",
        )
        self.checked = CheckedDrafts(experience="Built a Python API", replacements={"section_1": "Built a Python API"},
                                     revised_resume="Python API", to_confirm=["How many calls?"])

    def test_grounding_and_corrected_drafts(self):
        with patch("reports.generate", side_effect=[self.report, self.checked]):
            result = analyze_resume("Python API", "Python and SQL, Docker, JavaScript")
        self.assertEqual(result["missing_keywords"], ["SQL", "Docker"])
        self.assertEqual(result["experience"], "Built a Python API")
        self.assertEqual(result["simulation"][0]["rewrite"], "Built a Python API")
        self.assertEqual(result["to_confirm"], ["How many calls?"])

    def test_unverified_measurements(self):
        check_numbers("Cut errors by 12%", "Reduced errors by 12%")
        with self.assertRaises(HTTPException):
            check_numbers("Led 12 workshops", "Reduced errors by 12%")

    def test_editorial_notes_stay_out_of_download(self):
        self.checked.revised_resume = "Built 4 APIs [confirm scope] with FastAPI. See [1]."
        with patch("reports.generate", side_effect=[self.report, self.checked]):
            result = analyze_resume("Built 4 APIs with FastAPI. See [1].", "API developer")
        self.assertEqual(result["revised_resume"], "Built 4 APIs with FastAPI. See [1].")
        self.assertIn("confirm scope", result["to_confirm"])

    def test_incomplete_reports(self):
        for change in ({"overall_score": 101}, {"red_flags": ["one"]}, {"simulation": []},
                       {"missing_keywords": ["x"] * 6}, {"experience": " "}):
            with self.subTest(change=change), self.assertRaises(ValidationError):
                Screening.model_validate({**self.report.model_dump(), **change})

    def verify_with_replies(self, *replacements):
        # Two sections with identical titles must still get distinct replacements.
        self.report.simulation.append(self.report.simulation[0].model_copy(update={"rewrite": "Unchecked claim"}))
        responses = [self.report.model_dump_json()]
        for values in replacements:
            data = self.checked.model_dump()
            data["replacements"] = values
            responses.append(json.dumps(data))
        with patch.dict("os.environ", {"GEMINI_API_KEY": "sample"}), \
                patch("reports.genai.Client") as model:
            call = model.return_value.__enter__.return_value.models.generate_content
            call.side_effect = [SimpleNamespace(text=text) for text in responses]
            result = analyze_resume("Built a Python API", "SQL")
            return result, call.call_args_list

    def test_incomplete_verification_retries_and_maps_by_id(self):
        result, calls = self.verify_with_replies(
            {"section_2": "Second"}, {"section_2": "Second", "section_1": "First"}
        )
        self.assertEqual(len(calls), 3)
        self.assertIn("Include missing IDs: section_1", calls[-1].kwargs["contents"])
        schema = calls[1].kwargs["config"]["response_schema"]
        self.assertEqual(schema["properties"]["replacements"]["required"], ["section_1", "section_2"])
        self.assertEqual([s["rewrite"] for s in result["simulation"]], ["First", "Second"])

    def test_persistent_gap_withholds_only_unchecked_replacement(self):
        partial = {"section_1": "Reviewed", "unrelated": "Wrong section"}
        result, calls = self.verify_with_replies(partial, partial)
        self.assertEqual(len(calls), 3)
        self.assertEqual(result["overall_score"], 73)
        self.assertEqual(result["simulation"][0]["rewrite"], "Reviewed")
        self.assertIn("withheld", result["simulation"][1]["rewrite"])
        self.assertNotIn("Unchecked claim", json.dumps(result))
        self.assertNotIn("Wrong section", json.dumps(result))

    def test_unsupported_numbers_in_verified_section_still_block_report(self):
        with self.assertRaises(HTTPException):
            self.verify_with_replies({"section_1": "Increased by 70%", "section_2": "Built APIs"})
