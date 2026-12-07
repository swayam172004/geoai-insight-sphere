
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from services.area_classifier import classify_area, classify_geometry
from services.area_imagery import AreaImageryError
from services.classifier import ModelNotAvailable
from services.analysis_history import record_analysis
from services.auth import get_optional_current_user


router = APIRouter(tags=["Study Area AI Analysis"])


class AreaAnalysisRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    area_km: Literal[1, 2, 5] = 1


class GeometryAnalysisRequest(BaseModel):
    geometry: dict


@router.post("/classify-area")
def analyze_study_area(
    request: AreaAnalysisRequest,
    current_user: dict | None = Depends(get_optional_current_user),
):
    """Analyze a square study area and save successful results."""
    try:
        result = classify_area(
            latitude=request.latitude,
            longitude=request.longitude,
            area_km=request.area_km,
        )

        record_analysis(
            analysis_type="study_area_classification",
            source_endpoint="/api/classify-area",
            input_data={
                "latitude": request.latitude,
                "longitude": request.longitude,
                "area_km": request.area_km,
            },
            result_data=result,
            user_id=current_user["id"] if current_user else None,
        )

        return result

    except ModelNotAvailable as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    except AreaImageryError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Study-area analysis failed. Please try again later.",
        )


@router.post("/classify-geometry")
def analyze_selected_geometry(
    request: GeometryAnalysisRequest,
    current_user: dict | None = Depends(get_optional_current_user),
):
    """Analyze a selected polygon and save successful results."""
    try:
        result = classify_geometry(request.geometry)

        record_analysis(
            analysis_type="geometry_classification",
            source_endpoint="/api/classify-geometry",
            input_data={
                "geometry": request.geometry,
            },
            result_data=result,
            user_id=current_user["id"] if current_user else None,
        )

        return result

    except ModelNotAvailable as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    except AreaImageryError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Polygon analysis failed. Please try again later.",
        )
