
from fastapi import APIRouter, Depends, HTTPException, status

from models.request_models import CoordinateRequest
from models.response_models import ClassificationResponse
from services.classifier import ModelNotAvailable, NoImageryError, classify
from services.analysis_history import record_analysis
from services.auth import get_optional_current_user

router = APIRouter(tags=["AI Classification"])


@router.post("/classify", response_model=ClassificationResponse)
def classify_location(
    request: CoordinateRequest,
    current_user: dict | None = Depends(get_optional_current_user),
):
    try:
        result = classify(request.latitude, request.longitude)

        response = ClassificationResponse(**result)

        # Record only successfully completed classifications.
        record_analysis(
            analysis_type="ai_classification",
            source_endpoint="/api/classify",
            input_data={
                "latitude": request.latitude,
                "longitude": request.longitude,
            },
            result_data=response,
            user_id=current_user["id"] if current_user else None,
        )

        return response

    except ModelNotAvailable as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"success": False, "error": str(e)},
        )

    except NoImageryError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"success": False, "error": str(e)},
        )

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"success": False, "error": f"Classification failed: {e}"},
        )
