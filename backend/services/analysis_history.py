
import logging
from typing import Any

from fastapi.encoders import jsonable_encoder
from services.mongodb import save_analysis

logger = logging.getLogger("geoai.history")


def record_analysis(
    analysis_type: str,
    source_endpoint: str,
    input_data: dict[str, Any],
    result_data: Any,
):
    """
    Store a successful GeoAI analysis in MongoDB.

    Database failures must not interrupt a successful
    Earth Engine or AI analysis.
    """

    try:
        document = {
            "analysis_type": analysis_type,
            "source_endpoint": source_endpoint,
            "status": "completed",
            "input": jsonable_encoder(input_data),
            "result": jsonable_encoder(result_data),
        }

        return save_analysis(document)

    except Exception:
        logger.exception(
            "Could not save %s analysis to MongoDB",
            analysis_type,
        )
        return None
