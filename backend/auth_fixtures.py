"""Offline session fixtures. Only the public-key lookup is mocked."""
import os
import time
from unittest.mock import patch

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa

ISSUER = "https://clerk.example.com"
SITE = "http://localhost:3000"
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


def session(**overrides):
    now = int(time.time())
    claims = dict(iss=ISSUER, azp=SITE, sub="user_A", sid="sess_test",
                  iat=now, nbf=now, exp=now + 60)
    token = jwt.encode({**claims, **overrides}, KEY, algorithm="RS256", headers={"kid": "test"})
    return {"Authorization": "Bearer " + token}


def configure_auth(test):
    test.enterContext(patch.dict(os.environ, {"CLERK_ISSUER": ISSUER}))
    keys = test.enterContext(patch("authentication.clerk_keys"))
    keys.return_value.get_signing_key.return_value.key = KEY.public_key()
    return keys
