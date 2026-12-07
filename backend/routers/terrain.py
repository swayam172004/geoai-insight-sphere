
from fastapi import APIRouter, Depends, HTTPException, status

from models.request_models import CoordinateRequest
from models.response_models import ElevationResponse, SlopeResponse
from services.terrain import fetch_elevation, fetch_slope
from services.analysis_history import record_analysis
from services.auth import get_optional_current_user


router = APIRouter(tags=["Terrain Analysis"])


@router.post("/elevation", response_model=ElevationResponse)
def get_elevation(
    request: CoordinateRequest,
    current_user: dict | None = Depends(get_optional_current_user),
):
    try:
        res = fetch_elevation(request.latitude, request.longitude)
        response = ElevationResponse(**res)

        if response.success:
            record_analysis(
                analysis_type="elevation_analysis",
                source_endpoint="/api/elevation",
                input_data={
                    "latitude": request.latitude,
                    "longitude": request.longitude,
                },
                result_data=response,
                user_id=current_user["id"] if current_user else None,
            )

        return response

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "success": False,
                "error": f"Elevation retrieval failure: {str(e)}",
            },
        )


@router.post("/slope", response_model=SlopeResponse)
def get_slope(
    request: CoordinateRequest,
    current_user: dict | None = Depends(get_optional_current_user),
):
    try:
        res = fetch_slope(request.latitude, request.longitude)
        response = SlopeResponse(**res)

        if response.success:
            record_analysis(
                analysis_type="slope_analysis",
                source_endpoint="/api/slope",
                input_data={
                    "latitude": request.latitude,
                    "longitude": request.longitude,
                },
                result_data=response,
                user_id=current_user["id"] if current_user else None,
            )

        return response

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "success": False,
                "error": f"Slope computation failure: {str(e)}",
            },
        )
