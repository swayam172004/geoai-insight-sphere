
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
    user_id: str | None = None,
):
    """Save a successful analysis, optionally linked to an authenticated user."""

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

        # Attach only a server-verified user ID.
        if user_id:
            document["user_id"] = user_id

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
