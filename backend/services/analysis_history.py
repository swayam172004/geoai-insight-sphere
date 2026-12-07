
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
    """Save a successful analysis without interrupting the analysis."""

    logger.info(
        "History recording started: %s | %s",
        analysis_type,
        source_endpoint,
    )

    try:
        document = {
            "analysis_type": analysis_type,
            "source_endpoint": source_endpoint,
            "status": "completed",
            "input": jsonable_encoder(input_data),
            "result": jsonable_encoder(result_data),
        }

        record_id = save_analysis(document)

        logger.info(
            "HISTORY SAVE SUCCESS: %s | MongoDB ID: %s",
            analysis_type,
            record_id,
        )

        return record_id

    except Exception:
        logger.exception(
            "HISTORY SAVE FAILED: %s",
            analysis_type,
        )
        return None
