"""Clerk session verification for the browser API."""
import os
import re
from functools import lru_cache
from urllib.parse import urlsplit

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

security = HTTPBearer(auto_error=False)
LOCAL_ORIGINS = {"http://localhost:3000", "http://127.0.0.1:3000"}


def https_origin(value: str) -> bool:
    try:
        url = urlsplit(value)
        return bool(url.scheme == "https" and url.hostname and url.username is None
                    and url.password is None and url.port != 0 and value == f"https://{url.netloc}"
                    and re.fullmatch(r"[a-z0-9.-]+(:[0-9]+)?", url.netloc))
    except ValueError:
        return False


def allowed_hosts():
    hosts = [h.strip() for h in os.getenv("API_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")]
    if any(not re.fullmatch(r"[a-z0-9.-]+", host) for host in hosts):
        raise RuntimeError("API_ALLOWED_HOSTS must list exact hostnames without ports.")
    return hosts


@lru_cache
def allowed_origins():
    origins = {o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()}
    if any(o not in LOCAL_ORIGINS and not https_origin(o) for o in origins):
        raise RuntimeError("CORS_ORIGINS must list exact HTTPS origins or local development origins.")
    return origins or LOCAL_ORIGINS


@lru_cache
def clerk_keys(issuer: str):
    return jwt.PyJWKClient(issuer + "/.well-known/jwks.json", timeout=5)


def unauthorized():
    return HTTPException(401, "Sign in again to continue.", headers={"WWW-Authenticate": "Bearer"})


def bearer(credentials: HTTPAuthorizationCredentials = Depends(security)) -> str:
    if not credentials or len(credentials.credentials) > 8192:
        raise unauthorized()
    return credentials.credentials


def clerk_user(request: Request, token: str = Depends(bearer)) -> str:
    issuer = os.getenv("CLERK_ISSUER", "").strip()
    if not https_origin(issuer):
        raise HTTPException(503, "Clerk session verification is not configured.")
    origins = allowed_origins()
    origin = request.headers.get("origin")
    if origin is not None and origin not in origins:
        raise HTTPException(403, "Unapproved request origin.")
    # Only the configured instance supplies signing keys. Never follow token URLs.
    development = origins <= LOCAL_ORIGINS and issuer.endswith(".clerk.accounts.dev")
    try:
        header = jwt.get_unverified_header(token)
        if header.get("alg") != "RS256" or not isinstance(header.get("kid"), str) or not header["kid"]:
            raise unauthorized()
        key = clerk_keys(issuer).get_signing_key(header["kid"])
        claims = jwt.decode(
            token, key.key, algorithms=["RS256"], issuer=issuer,
            leeway=12 if development else 0,
            options={"require": ["iss", "exp", "iat", "nbf", "azp", "sub", "sid"]},
        )
    except jwt.exceptions.PyJWKClientConnectionError:
        raise HTTPException(503, "Sign-in verification is temporarily unavailable.") from None
    except (jwt.PyJWTError, ValueError, TypeError, OverflowError):
        raise unauthorized() from None
    party = claims["azp"]
    if not isinstance(party, str) or party not in origins or (origin is not None and party != origin):
        raise HTTPException(403, "Session issued for a different application.")
    if (claims.get("sts", "active") != "active"
            or not isinstance(claims["sid"], str) or not claims["sid"].startswith("sess_")
            or not isinstance(claims["sub"], str) or not re.fullmatch(r"user_[a-zA-Z0-9]+", claims["sub"])):
        raise unauthorized()
    return claims["sub"]
