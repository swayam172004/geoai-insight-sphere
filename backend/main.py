
import asyncio
import logging
from contextlib import asynccontextmanager

import ee

from fastapi import FastAPI, Request, HTTPException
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
    map_layers,
)
from services.earth_engine import init_earth_engine, get_status
from services.mongodb import test_mongodb_connection

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("geoai")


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


@app.get("/api/database/test")
def test_database():
    """Test the MongoDB Atlas connection."""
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


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    logger.warning(f"Validation failure at {request.url.path}: {exc}")
    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "error": "Invalid request parameters. Ensure latitude [-90..90] and longitude [-180..180] are numeric.",
            "details": exc.errors()
        }
    )


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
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
