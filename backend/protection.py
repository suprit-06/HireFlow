"""Limits for HireFlow's single-process API."""
import time
from collections import deque
from threading import Lock

from fastapi import Request
from fastapi.responses import JSONResponse

UPLOAD_PATHS = {"/upload-resume", "/profile/resume", "/resume/analyze", "/resume/tailor"}
UPLOAD_BYTES = 5 * 1024 * 1024
# Allow space for the job description, edited draft and multipart boundaries.
FORM_BYTES = UPLOAD_BYTES + 512 * 1024
TEXT_BYTES = 768 * 1024


class RequestBudget:
    """Bound both requests and bookkeeping. Multi-worker hosts need shared limits."""
    def __init__(self, limit=30, interval=60):
        self.limit = limit
        self.interval = interval
        self.clients = {}
        self.lock = Lock()

    def accept(self, address):
        with self.lock:
            cutoff = time.monotonic() - self.interval
            if address not in self.clients and len(self.clients) >= 1024:
                self.clients = {k: v for k, v in self.clients.items() if v and v[-1] > cutoff}
                if len(self.clients) >= 1024:
                    return False
            history = self.clients.setdefault(address, deque())
            while history and history[0] <= cutoff:
                history.popleft()
            if len(history) >= self.limit:
                return False
            history.append(time.monotonic())
            return True


budget = RequestBudget()


def rejection(status, detail):
    return JSONResponse({"detail": detail}, status_code=status)


async def protect(request: Request, call_next):
    response = None
    if request.method == "POST":
        # All supported browser requests have a known length. Reject unknown or
        # oversized bodies before FastAPI parses JSON or spools multipart files.
        length = request.headers.get("content-length", "")
        maximum = FORM_BYTES if request.url.path in UPLOAD_PATHS else TEXT_BYTES
        if not length.isascii() or not length.isdecimal() or "transfer-encoding" in request.headers:
            response = rejection(411, "A known request length is required.")
        elif len(length) > 10 or int(length) > maximum:
            response = rejection(413, "Request exceeds the allowed size.")
        elif not request.client or not budget.accept(request.client.host):
            response = rejection(429, "Too many requests. Try again in a minute.")
            response.headers["Retry-After"] = str(budget.interval)
    if response is None:
        response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    return response
