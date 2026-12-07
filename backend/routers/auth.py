
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.errors import DuplicateKeyError

from models.auth_models import (
    RegisterRequest,
    LoginRequest,
    UserPublic,
    AuthResponse,
)

from services.auth import (
    get_users_collection,
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    ensure_auth_configured,
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_user(request: RegisterRequest):
    try:
        ensure_auth_configured()

        users = get_users_collection()

        # Enforce one account per normalized email address.
        users.create_index("email", unique=True)

        email = str(request.email).strip().lower()

        document = {
            "email": email,
            "password_hash": hash_password(request.password),
            "created_at": datetime.now(timezone.utc),
            "is_active": True,
            "role": "user",
        }

        result = users.insert_one(document)

        token = create_access_token(str(result.inserted_id))

        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": str(result.inserted_id),
                "email": email,
                "created_at": document["created_at"],
            },
        }

    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    except RuntimeError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication is not configured on the server.",
        )


@router.post("/login", response_model=AuthResponse)
def login_user(request: LoginRequest):
    try:
        ensure_auth_configured()

        users = get_users_collection()

        email = str(request.email).strip().lower()

        user = users.find_one({
            "email": email,
            "is_active": True,
        })

        if (
            not user
            or not verify_password(
                request.password,
                user["password_hash"],
            )
        ):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        token = create_access_token(str(user["_id"]))

        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": str(user["_id"]),
                "email": user["email"],
                "created_at": user["created_at"],
            },
        }

    except RuntimeError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication is not configured on the server.",
        )


@router.get("/me", response_model=UserPublic)
def read_current_user(
    current_user: dict = Depends(get_current_user),
):
    return current_user
