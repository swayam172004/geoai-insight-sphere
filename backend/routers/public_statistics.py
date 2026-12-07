
import logging

from fastapi import APIRouter, HTTPException

from services.mongodb import get_analysis_statistics


logger = logging.getLogger("geoai.public_statistics")

router = APIRouter(tags=["Public Statistics"])


@router.get("/public/statistics")
def get_public_statistics():
    """Return aggregate statistics without exposing individual records."""

    try:
        statistics = get_analysis_statistics()

        public_data = {
            "total_analyses": statistics["total_analyses"],
            "analysis_types_count": statistics["analysis_types_count"],
            "coordinate_analyses": statistics["coordinate_analyses"],
            "unique_coordinate_locations": statistics[
                "unique_coordinate_locations"
            ],
            "latest_analysis_at": statistics["latest_analysis_at"],
            "analysis_type_distribution": statistics[
                "analysis_type_distribution"
            ],
            "monthly_activity": statistics["monthly_activity"],
        }

        return {
            "success": True,
            "statistics": public_data,
        }

    except Exception:
        logger.exception("Public statistics retrieval failed")

        raise HTTPException(
            status_code=503,
            detail="Public statistics are temporarily unavailable.",
        )
