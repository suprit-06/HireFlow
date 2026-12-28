import os
import io
import logging
import uuid
from functools import lru_cache

import jwt
import pdfplumber
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from starlette.middleware.trustedhost import TrustedHostMiddleware
from authentication import allowed_hosts, allowed_origins, bearer, clerk_user, unauthorized
from supabase import create_client

from reports import analyze_resume, tailor_resume
from exports import export_document
from profile_resume import docx_text, extract_profile
from protection import UPLOAD_BYTES, protect, rejection
import interviews
from interview_store import load_saved, local_session, save_remote

load_dotenv()
logger = logging.getLogger(__name__)
app = FastAPI(title="HireFlow Backend", docs_url=None, redoc_url=None, openapi_url=None)
app.middleware("http")(protect)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=allowed_hosts())
app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(allowed_origins()),
    allow_credentials=False, allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)
BUCKET = "resumes"
MAX_FILE_SIZE = UPLOAD_BYTES


@app.exception_handler(RequestValidationError)
async def validation_error(_request, _error):
    # Default validation details can include entire answers, resumes or job descriptions.
    return rejection(422, "Invalid input. Check required fields and length limits.")


def required_setting(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise HTTPException(status_code=503, detail=f"Server configuration missing: {name}")
    return value


@lru_cache
def get_supabase():
    try:
        return create_client(required_setting("SUPABASE_URL"), required_setting("SUPABASE_KEY"))
    except HTTPException:
        raise
    except Exception:
        logger.error("Failed to configure Supabase")
        raise HTTPException(status_code=503, detail="Supabase configuration is invalid")


def get_user(token: str = Depends(bearer)) -> str:
    client = get_supabase()
    try:
        result = client.auth.get_user(token)
        if not result.user or not result.user.id:
            raise ValueError("Missing user")
        return str(result.user.id)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired sign-in token")


@app.get("/health")
def health():
    return {"status": "ok"}


def read_resume(file: UploadFile) -> tuple[bytes, str]:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")
    contents = file.file.read(MAX_FILE_SIZE + 1)
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="Resume must be 5 MB or smaller")
    if not contents.startswith(b"%PDF-"):
        raise HTTPException(400, "Choose a valid PDF resume.")
    try:
        with pdfplumber.open(io.BytesIO(contents)) as pdf:
            if len(pdf.pages) > 40:
                raise HTTPException(413, "Choose a resume with at most 40 pages.")
            pages = []
            total = 0
            for page in pdf.pages:
                text = page.extract_text() or ""
                total += len(text)
                if total > 120000:
                    raise HTTPException(413, "Resume text exceeds 120,000 characters.")
                pages.append(text)
            raw_text = "\n".join(pages).strip()
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Could not read the PDF file")
    if not raw_text:
        raise HTTPException(status_code=400, detail="The PDF contains no extractable text")
    return contents, raw_text


@app.post("/upload-resume")
def upload_resume(file: UploadFile = File(...), user_id: str = Depends(get_user)):
    contents, raw_text = read_resume(file)

    client = get_supabase()
    path = f"{user_id}/{uuid.uuid4()}.pdf"
    try:
        client.storage.from_(BUCKET).upload(path, contents, file_options={"content-type": "application/pdf"})
        try:
            response = client.table("resumes").insert({"user_id": user_id, "file_url": path, "raw_text": raw_text}).execute()
            resume_id = response.data[0]["id"]
        except Exception:
            try:
                client.storage.from_(BUCKET).remove([path])
            except Exception:
                logger.error("Failed to clean up uploaded resume")
            raise
    except Exception:
        logger.error("Failed to store resume")
        raise HTTPException(status_code=502, detail="Could not store resume")
    return {"resume_id": resume_id, "text_preview": raw_text[:500]}


def validate_job_description(jd_text: str) -> None:
    if not jd_text.strip():
        raise HTTPException(status_code=400, detail="Job description is required")
    if len(jd_text) > 30000:
        raise HTTPException(status_code=400, detail="Job description is too long")


@app.post("/profile/resume", dependencies=[Depends(clerk_user)])
def profile_resume(response: Response, file: UploadFile = File(...)):
    response.headers["Cache-Control"] = "no-store"
    name = (file.filename or "").lower()
    if name.endswith(".pdf"):
        _, text = read_resume(file)
    elif name.endswith(".docx"):
        contents = file.file.read(MAX_FILE_SIZE + 1)
        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(413, "Resume must be 5 MB or smaller.")
        text = docx_text(contents)
    else:
        raise HTTPException(400, "Choose a PDF or DOCX resume.")
    return extract_profile(text)


app.post("/export", dependencies=[Depends(clerk_user)])(export_document)


def interview_owner(request: Request, token: str = Depends(bearer)) -> tuple[str, str]:
    # Only use the issuer hint to choose a verifier. Each verifier authenticates
    # the token independently and supplies its own trusted account identifier.
    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    if supabase_url:
        try:
            hint = jwt.decode(token, options={"verify_signature": False}).get("iss")
        except (jwt.PyJWTError, ValueError, TypeError):
            raise unauthorized() from None
        if hint == supabase_url + "/auth/v1":
            return "supabase", get_user(token)
    return "clerk", clerk_user(request, token)


def read_interview(interview_id: uuid.UUID, owner=Depends(interview_owner)):
    provider, user_id = owner
    if provider == "supabase":
        return load_saved(get_supabase(), user_id, interview_id)
    return local_session(interview_id, user_id)


def store_interview(owner, session, previous=None):
    provider, user_id = owner
    if provider == "supabase":
        save_remote(get_supabase(), user_id, session, previous)
    else:
        local_session(session.id, user_id, session, previous)


@app.post("/interview/start")
def start_interview(data: interviews.Start, owner=Depends(interview_owner)):
    required_setting("GEMINI_API_KEY")
    session = interviews.begin(data)
    store_interview(owner, session)
    return session.result()


@app.post("/interview/{interview_id}/respond")
def answer_interview(data: interviews.Answer, owner=Depends(interview_owner),
                     session: interviews.Interview = Depends(read_interview)):
    updated = interviews.respond(session, data)
    if updated is not session:
        store_interview(owner, updated, session)
    return updated.result()


@app.get("/interview/{interview_id}/transcript")
def interview_transcript(session: interviews.Interview = Depends(read_interview)):
    return session.transcript()


@app.get("/interview/{interview_id}/summary")
def interview_summary(session: interviews.Interview = Depends(read_interview)):
    if not session.review:
        raise HTTPException(409, "Finish the interview to see feedback.")
    return session.result()


@app.post("/resume/tailor", dependencies=[Depends(clerk_user)])
def tailor_document(file: UploadFile = File(...), jd_text: str = Form(...),
                 revised_resume: str = Form(..., max_length=60000)):
    validate_job_description(jd_text)
    if not revised_resume.strip():
        raise HTTPException(400, "A revised resume is required")
    _, original = read_resume(file)
    return tailor_resume(original, revised_resume, jd_text)


@app.post("/resume/analyze", dependencies=[Depends(clerk_user)])
def analyze_document(file: UploadFile = File(...), jd_text: str = Form(...)):
    validate_job_description(jd_text)
    _, resume_text = read_resume(file)
    return analyze_resume(resume_text, jd_text)


@app.post("/screen")
def screen_resume(resume_id: str = Form(...), jd_text: str = Form(...), user_id: str = Depends(get_user)):
    validate_job_description(jd_text)
    client = get_supabase()
    try:
        response = client.table("resumes").select("raw_text").eq("id", resume_id).eq("user_id", user_id).limit(1).execute()
    except Exception:
        logger.error("Failed to load resume")
        raise HTTPException(status_code=502, detail="Could not load resume")
    if not response.data:
        raise HTTPException(status_code=404, detail="Resume not found")
    result = analyze_resume(response.data[0]["raw_text"], jd_text)
    try:
        client.table("screenings").insert({"resume_id": resume_id, "jd_text": jd_text, "overall_score": result["overall_score"],
            "strengths": result["strengths"], "weaknesses": result["weaknesses"],
            "missing_keywords": result["missing_keywords"], "ai_feedback": result["feedback"]}).execute()
    except Exception:
        logger.error("Failed to save screening")
        raise HTTPException(status_code=502, detail="Could not save screening")
    return result


@app.get("/screenings")
def list_screenings(user_id: str = Depends(get_user)):
    try:
        return get_supabase().table("screenings").select("*, resumes!inner(user_id)").eq("resumes.user_id", user_id).execute().data
    except HTTPException:
        raise
    except Exception:
        logger.error("Failed to load screenings")
        raise HTTPException(status_code=502, detail="Could not load screenings")
