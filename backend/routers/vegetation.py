
from fastapi import APIRouter, Depends, HTTPException, status

from models.request_models import CoordinateRequest
from models.response_models import NDVIResponse, NDWIResponse, NDBIResponse
from services.vegetation import fetch_ndvi, fetch_ndwi, fetch_ndbi
from services.analysis_history import record_analysis
from services.auth import get_optional_current_user


router = APIRouter(tags=["Vegetation & Indices"])


@router.post("/ndvi", response_model=NDVIResponse)
def get_ndvi(
    request: CoordinateRequest,
    current_user: dict | None = Depends(get_optional_current_user),
):
    try:
        res = fetch_ndvi(request.latitude, request.longitude)
        response = NDVIResponse(**res)

        if response.success:
            record_analysis(
                analysis_type="ndvi_analysis",
                source_endpoint="/api/ndvi",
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
                "error": f"NDVI calculation failure: {str(e)}",
            },
        )


@router.post("/ndwi", response_model=NDWIResponse)
def get_ndwi(
    request: CoordinateRequest,
    current_user: dict | None = Depends(get_optional_current_user),
):
    try:
        res = fetch_ndwi(request.latitude, request.longitude)
        response = NDWIResponse(**res)

        if response.success:
            record_analysis(
                analysis_type="ndwi_analysis",
                source_endpoint="/api/ndwi",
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
                "error": f"NDWI calculation failure: {str(e)}",
            },
        )


@router.post("/ndbi", response_model=NDBIResponse)
def get_ndbi(
    request: CoordinateRequest,
    current_user: dict | None = Depends(get_optional_current_user),
):
    try:
        res = fetch_ndbi(request.latitude, request.longitude)
        response = NDBIResponse(**res)

        if response.success:
            record_analysis(
                analysis_type="ndbi_analysis",
                source_endpoint="/api/ndbi",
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
                "error": f"NDBI calculation failure: {str(e)}",
            },
        )
