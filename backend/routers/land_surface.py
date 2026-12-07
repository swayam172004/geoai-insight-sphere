
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from services.land_surface import (
    analyze_land_surface,
    analyze_land_surface_geometry,
)
from services.analysis_history import record_analysis
from services.auth import get_optional_current_user


router = APIRouter(
    prefix="/land-surface",
    tags=["Land Surface Analysis"],
)


class LandSurfaceRequest(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    radius_meters: int = Field(default=1000, ge=1, le=10000)


class LandSurfaceGeometryRequest(BaseModel):
    geometry: dict


@router.post("/analyze")
async def analyze_land_surface_route(
    request: LandSurfaceRequest,
    current_user: dict | None = Depends(get_optional_current_user),
):
    try:
        result = analyze_land_surface(
            request.latitude,
            request.longitude,
            request.radius_meters,
        )

        response = {
            "status": "success",
            "data": result,
        }

        record_analysis(
            analysis_type="land_surface_analysis",
            source_endpoint="/api/land-surface/analyze",
            input_data={
                "latitude": request.latitude,
                "longitude": request.longitude,
                "radius_meters": request.radius_meters,
            },
            result_data=response,
            user_id=current_user["id"] if current_user else None,
        )

        return response

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/analyze-geometry")
async def analyze_land_surface_geometry_route(
    request: LandSurfaceGeometryRequest,
    current_user: dict | None = Depends(get_optional_current_user),
):
    try:
        result = analyze_land_surface_geometry(request.geometry)

        response = {
            "status": "success",
            "data": result,
        }

        record_analysis(
            analysis_type="land_surface_geometry_analysis",
            source_endpoint="/api/land-surface/analyze-geometry",
            input_data={
                "geometry": request.geometry,
            },
            result_data=response,
            user_id=current_user["id"] if current_user else None,
        )

        return response

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
