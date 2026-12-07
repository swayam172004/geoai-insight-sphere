
import os
from datetime import datetime, timedelta, timezone

import jwt
from bson import ObjectId
from fastapi import Depends, HTTPException, status
from fastapi.security import (
    HTTPAuthorizationCredentials,
    HTTPBearer,
)
from jwt.exceptions import InvalidTokenError
from pwdlib import PasswordHash

from services.mongodb import get_mongodb_client


password_hash = PasswordHash.recommended()
bearer_scheme = HTTPBearer(auto_error=False)

JWT_ALGORITHM = "HS256"
JWT_ISSUER = "geoai-earth-intelligence"
JWT_AUDIENCE = "geoai-users"


def get_users_collection():
    client = get_mongodb_client()
    return client["geoai"]["users"]


def get_auth_settings():
    secret = os.getenv("JWT_SECRET_KEY", "").strip()

    if len(secret.encode("utf-8")) < 32:
        raise RuntimeError(
            "JWT_SECRET_KEY must contain at least 32 bytes."
        )

    try:
        expiry_minutes = int(
            os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")
        )
    except ValueError:
        raise RuntimeError(
            "ACCESS_TOKEN_EXPIRE_MINUTES must be an integer."
        )

    if not 5 <= expiry_minutes <= 1440:
        raise RuntimeError(
            "Access token expiry must be between 5 and 1440 minutes."
        )

    return secret, expiry_minutes


def ensure_auth_configured():
    get_auth_settings()


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(
    plain_password: str,
    hashed_password: str,
) -> bool:
    return password_hash.verify(
        plain_password,
        hashed_password,
    )


def create_access_token(user_id: str) -> str:
    secret, expiry_minutes = get_auth_settings()

    now = datetime.now(timezone.utc)

    payload = {
        "sub": user_id,
        "iss": JWT_ISSUER,
        "aud": JWT_AUDIENCE,
        "iat": now,
        "exp": now + timedelta(minutes=expiry_minutes),
    }

    return jwt.encode(
        payload,
        secret,
        algorithm=JWT_ALGORITHM,
    )


def _resolve_user(credentials):
    try:
        secret, _ = get_auth_settings()

        payload = jwt.decode(
            credentials.credentials,
            secret,
            algorithms=[JWT_ALGORITHM],
            issuer=JWT_ISSUER,
            audience=JWT_AUDIENCE,
            options={
                "require": [
                    "sub",
                    "exp",
                    "iat",
                    "iss",
                    "aud",
                ]
            },
        )

        user_id = payload.get("sub")

        if not isinstance(user_id, str) or not ObjectId.is_valid(user_id):
            raise InvalidTokenError("Invalid user identifier.")

        user = get_users_collection().find_one({
            "_id": ObjectId(user_id),
            "is_active": True,
        })

        if not user:
            raise InvalidTokenError("User account is unavailable.")

        return {
            "id": str(user["_id"]),
            "email": user["email"],
            "created_at": user["created_at"],
        }

    except RuntimeError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication is not configured on the server.",
        )

    except InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token.",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
):
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return _resolve_user(credentials)


def get_optional_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
):
    """
    Allow public requests, but identify authenticated users.
    Invalid supplied tokens are rejected.
    """

    if credentials is None:
        return None

    return _resolve_user(credentials)
