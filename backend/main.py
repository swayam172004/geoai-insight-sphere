
import asyncio
import logging
import os
import secrets
from contextlib import asynccontextmanager

import ee

from fastapi import (
    FastAPI,
    Request,
    HTTPException,
    Query,
    Depends,
    Header,
)
from pydantic import BaseModel, Field
from config import CORS_ORIGINS, GEE_PROJECT_ID

from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError

from routers import (
    landcover,
    vegetation,
    terrain,
    weather,
    analysis,
    classify,
    land_surface,
    area_analysis,
    map_layers,auth,
    public_statistics,
)

from services.earth_engine import init_earth_engine, get_status

from services.mongodb import (
    test_mongodb_connection,
    save_analysis,
    get_recent_analyses,
    get_analysis_history,
    get_analysis_statistics,
    get_user_analysis_history,
)
from services.auth import get_current_user

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)

logger = logging.getLogger("geoai")


def require_admin(
    x_admin_key: str | None = Header(default=None),
):
    """Protect private database-management endpoints."""

    expected_key = os.getenv("ADMIN_API_KEY", "").strip()

    if not expected_key:
        raise HTTPException(
            status_code=503,
            detail="Admin access is not configured on the server.",
        )

    if not x_admin_key or not secrets.compare_digest(
        x_admin_key,
        expected_key,
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid or missing admin key.",
        )

    return True


class TestAnalysis(BaseModel):
    analysis_type: str = Field(default="test", max_length=50)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    status: str = Field(default="completed", max_length=50)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        await asyncio.to_thread(init_earth_engine)
    except Exception as e:
        logger.error(f"Earth Engine not ready at startup: {e}")

    yield


app = FastAPI(
    title="GeoAI Earth Intelligence Platform API",
    version="1.0.0",
    description="Modular, production-ready FastAPI backend for Google Earth Engine.",
    lifespan=lifespan,
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=CORS_ORIGINS != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# Existing API routers
app.include_router(landcover.router, prefix="/api")
app.include_router(vegetation.router, prefix="/api")
app.include_router(terrain.router, prefix="/api")
app.include_router(weather.router, prefix="/api")
app.include_router(analysis.router, prefix="/api")
app.include_router(classify.router, prefix="/api")
app.include_router(area_analysis.router, prefix="/api")
app.include_router(land_surface.router, prefix="/api")
app.include_router(map_layers.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(public_statistics.router, prefix="/api")

@app.get("/")
def root():
    return {
        "status": "online",
        "service": "GeoAI Earth Intelligence Platform API",
        "documentation": "/docs"
    }


@app.get("/health")
def health():
    """Existing Earth Engine health check."""
    ee_status = get_status()

    return {
        "status": "ok" if ee_status["initialized"] else "degraded",
        "earth_engine": ee_status
    }


# MongoDB connection test
@app.get("/api/database/test")
def test_database(
    admin_authenticated: bool = Depends(require_admin),
):
    try:
        test_mongodb_connection()

        return {
            "success": True,
            "database": "connected",
            "database_name": "geoai",
            "collection": "analysis_records"
        }

    except Exception:
        logger.exception("MongoDB connection test failed")

        raise HTTPException(
            status_code=503,
            detail={
                "success": False,
                "database": "unavailable",
                "message": "MongoDB connection failed. Check environment variables and Atlas network access."
            }
        )


# Insert a test analysis record
@app.post("/api/database/test-insert")
def test_database_insert(
    data: TestAnalysis,
    admin_authenticated: bool = Depends(require_admin),
):
    try:
        record_id = save_analysis(data.model_dump())

        return {
            "success": True,
            "message": "Test analysis saved successfully",
            "record_id": record_id
        }

    except Exception:
        logger.exception("MongoDB test insertion failed")

        raise HTTPException(
            status_code=503,
            detail={
                "success": False,
                "message": "Could not save test analysis to MongoDB."
            }
        )


# Retrieve recent raw database records
@app.get("/api/database/test-read")
def test_database_read(
    limit: int = Query(default=10, ge=1, le=50),
    admin_authenticated: bool = Depends(require_admin),
):
    try:
        records = get_recent_analyses(limit)

        return {
            "success": True,
            "count": len(records),
            "records": records
        }

    except Exception:
        logger.exception("MongoDB test retrieval failed")

        raise HTTPException(
            status_code=503,
            detail={
                "success": False,
                "message": "Could not retrieve analysis records from MongoDB."
            }
        )


# Main analysis history API
@app.get("/api/history")
def read_analysis_history(
    limit: int = Query(default=20, ge=1, le=100),
    skip: int = Query(default=0, ge=0),
    analysis_type: str | None = Query(
        default=None,
        min_length=1,
        max_length=80,
    ),
    admin_authenticated: bool = Depends(require_admin),
):
    """Retrieve completed GeoAI analyses with pagination and optional filtering."""

    try:
        history = get_analysis_history(
            limit=limit,
            skip=skip,
            analysis_type=analysis_type,
        )

        return {
            "success": True,
            "total": history["total"],
            "count": len(history["records"]),
            "limit": limit,
            "skip": skip,
            "analysis_type": analysis_type,
            "records": history["records"],
        }

    except Exception:
        logger.exception("Analysis history retrieval failed")

        raise HTTPException(
            status_code=503,
            detail={
                "success": False,
                "message": "Could not retrieve analysis history."
            }
        )


@app.get("/api/my/history")
def read_my_analysis_history(
    limit: int = Query(default=20, ge=1, le=100),
    skip: int = Query(default=0, ge=0),
    analysis_type: str | None = Query(
        default=None,
        min_length=1,
        max_length=80,
    ),
    current_user: dict = Depends(get_current_user),
):
    """Retrieve only the authenticated user's analysis history."""

    try:
        history = get_user_analysis_history(
            user_id=current_user["id"],
            limit=limit,
            skip=skip,
            analysis_type=analysis_type,
        )

        return {
            "success": True,
            "total": history["total"],
            "count": len(history["records"]),
            "limit": limit,
            "skip": skip,
            "analysis_type": analysis_type,
            "records": history["records"],
        }

    except Exception:
        logger.exception("Personal analysis history retrieval failed")

        raise HTTPException(
            status_code=503,
            detail={
                "success": False,
                "message": "Could not retrieve your analysis history.",
            },
        )

@app.get("/api/statistics")
def read_analysis_statistics(
    admin_authenticated: bool = Depends(require_admin),
):
    """Retrieve real MongoDB-based GeoAI statistics."""

    try:
        statistics = get_analysis_statistics()

        return {
            "success": True,
            "statistics": statistics,
        }

    except Exception:
        logger.exception("Analysis statistics retrieval failed")

        raise HTTPException(
            status_code=503,
            detail={
                "success": False,
                "message": "Could not calculate analysis statistics."
            }
        )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request,
    exc: RequestValidationError
):
    logger.warning(
        f"Validation failure at {request.url.path}: {exc}"
    )

    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "error": "Invalid request parameters. Ensure latitude [-90..90] and longitude [-180..180] are numeric.",
            "details": exc.errors()
        }
    )


@app.exception_handler(Exception)
async def global_exception_handler(
    request: Request,
    exc: Exception
):
    logger.error(
        f"Global unhandled error at {request.url.path}: {exc}",
        exc_info=True
    )

    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": "Internal server processing error. Please check server logs."
        }
    )


@app.get("/api/earth-engine/test")
def test_earth_engine():
    try:
        init_earth_engine()

        result = ee.Number(1).add(1).getInfo()

        return {
            "success": True,
            "earth_engine": "connected",
            "project_id": GEE_PROJECT_ID,
            "computation_test": "passed",
            "result": result
        }

    except Exception as e:
        logger.exception("Earth Engine test failed")

        raise HTTPException(
            status_code=503,
            detail={
                "success": False,
                "earth_engine": "unavailable",
                "error": str(e)
            }
        )
