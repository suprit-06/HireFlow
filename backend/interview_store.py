"""Bounded local sessions and optional authenticated Supabase persistence."""
import logging
import time
from contextlib import contextmanager
from threading import Lock
from uuid import UUID

from fastapi import HTTPException

from interviews import Interview

TTL = 2 * 60 * 60
MAX_LOCAL = 100
_local: dict[UUID, tuple[float, str, Interview]] = {}
_lock = Lock()


def local_session(key: UUID, owner: str, save: Interview | None = None,
                  previous: Interview | None = None) -> Interview:
    with _lock:
        now = time.monotonic()
        for old in [k for k, (expires, _, _) in _local.items() if expires <= now]:
            del _local[old]
        if save is not None and previous is None:
            if len(_local) >= MAX_LOCAL:
                raise HTTPException(503, "Too many active interviews. Try again later.")
            current = save
        else:
            item = _local.get(key)
            if not item or item[1] != owner:
                raise HTTPException(404, "Interview unavailable or expired.")
            current = item[2]
            # Gemini calls run outside the lock. Commit only against the version read.
            if save is not None:
                if current is not previous:
                    raise HTTPException(409, "Another answer was saved. Reload the interview.")
                current = save
        _local[key] = now + TTL, owner, current
        return current


@contextmanager
def database_errors():
    try:
        yield
    except HTTPException:
        raise
    except Exception as exc:
        if getattr(exc, "code", "") == "HF409":
            raise HTTPException(409, "Another answer was saved. Reload the interview.") from None
        logging.warning("Interview storage error (%s)", type(exc).__name__)
        raise HTTPException(503, "Interview storage unavailable. Check the interview migration.") from None


def load_saved(client, owner: str, key: UUID) -> Interview:
    with database_errors():
        rows = (client.table("interviews")
                .select("id,jd_text,review,interview_turns(turn_order,speaker,message,created_at)")
                .eq("user_id", owner).eq("id", str(key)).limit(1).execute().data)
        if not rows:
            raise HTTPException(404, "Interview unavailable or expired.")
        row = rows[0]
        turns = sorted(row["interview_turns"], key=lambda t: t["turn_order"])
        return Interview(id=key, jd_text=row["jd_text"], turns=turns, review=row["review"])


def save_remote(client, owner: str, session: Interview, previous: Interview | None):
    offset = len(previous.turns) if previous else 0
    with database_errors():
        client.rpc("save_interview_turns", {
            "p_id": str(session.id), "p_owner": owner, "p_expected": offset,
            "p_jd": None if previous else session.jd_text,
            "p_turns": [turn.model_dump(mode="json") for turn in session.turns[offset:]],
            "p_review": session.review.model_dump() if session.review else None,
            "p_score": session.review.score if session.review else None,
        }).execute()
