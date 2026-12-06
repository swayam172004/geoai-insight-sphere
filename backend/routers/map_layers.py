
import logging

from fastapi import APIRouter, HTTPException

from services.map_layers import get_map_layer

logger = logging.getLogger("geoai")

router = APIRouter(tags=["Interactive Map Layers"])


@router.get("/map-layers/{layer_name}")
def get_map_layer_route(layer_name: str):
    """Return an Earth Engine tile URL for an Interactive Map layer."""

    try:
        return get_map_layer(layer_name)

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )

    except Exception:
        logger.exception(
            "Failed to generate Interactive Map layer: %s",
            layer_name,
        )
        raise HTTPException(
            status_code=503,
            detail="Map layer is temporarily unavailable. Please try again.",
        )
