
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from services.area_classifier import classify_area, classify_geometry
from services.area_imagery import AreaImageryError
from services.classifier import ModelNotAvailable


router = APIRouter(tags=["Study Area AI Analysis"])


class AreaAnalysisRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    area_km: Literal[1, 2, 5] = 1


class GeometryAnalysisRequest(BaseModel):
    geometry: dict


@router.post("/classify-area")
def analyze_study_area(request: AreaAnalysisRequest):
    """Existing square-area analysis endpoint."""
    try:
        return classify_area(
            latitude=request.latitude,
            longitude=request.longitude,
            area_km=request.area_km,
        )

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
def analyze_selected_geometry(request: GeometryAnalysisRequest):
    """Analyze the exact polygon selected on the Interactive Map."""
    try:
        return classify_geometry(request.geometry)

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
