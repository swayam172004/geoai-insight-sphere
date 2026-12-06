
"""Earth Engine map tile services for the Interactive Map."""

from datetime import datetime, timedelta, timezone
from threading import Lock
import time

import ee

from services.earth_engine import init_earth_engine


_cache = {}
_cache_lock = Lock()
CACHE_SECONDS = 900


def _sentinel_composite():
    """Build a recent, cloud-masked Sentinel-2 composite."""

    end = datetime.now(timezone.utc)
    start = end - timedelta(days=180)

    def mask_clouds(image):
        scl = image.select("SCL")
        mask = (
            scl.neq(3)
            .And(scl.neq(8))
            .And(scl.neq(9))
            .And(scl.neq(10))
            .And(scl.neq(11))
        )
        return image.updateMask(mask)

    collection = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterDate(
            start.strftime("%Y-%m-%d"),
            end.strftime("%Y-%m-%d"),
        )
        .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 40))
        .map(mask_clouds)
    )

    return collection.median().divide(10000)


def _get_layer_image(layer_name):
    """Return an Earth Engine image and its visualization settings."""

    if layer_name in ("ndvi", "ndwi", "ndbi", "sentinel"):
        sentinel = _sentinel_composite()

        if layer_name == "ndvi":
            return (
                sentinel.normalizedDifference(["B8", "B4"]),
                {
                    "min": -0.2,
                    "max": 0.8,
                    "palette": [
                        "8c510a",
                        "d8b365",
                        "f6e8c3",
                        "c7eae5",
                        "5ab4ac",
                        "01665e",
                    ],
                },
            )

        if layer_name == "ndwi":
            return (
                sentinel.normalizedDifference(["B3", "B8"]),
                {
                    "min": -0.5,
                    "max": 0.5,
                    "palette": [
                        "a6611a",
                        "dfc27d",
                        "f5f5f5",
                        "80cdc1",
                        "018571",
                    ],
                },
            )

        if layer_name == "ndbi":
            return (
                sentinel.normalizedDifference(["B11", "B8"]),
                {
                    "min": -0.5,
                    "max": 0.5,
                    "palette": [
                        "2166ac",
                        "f7f7f7",
                        "b2182b",
                    ],
                },
            )

        return (
            sentinel.select(["B4", "B3", "B2"]),
            {
                "min": 0.02,
                "max": 0.3,
                "gamma": 1.2,
            },
        )

    if layer_name == "landcover":
        image = (
            ee.ImageCollection("ESA/WorldCover/v200")
            .first()
            .select("Map")
        )
        return (
            image,
            {
                "min": 10,
                "max": 100,
                "palette": [
                    "006400",
                    "ffbb22",
                    "ffff4c",
                    "f096ff",
                    "fa0000",
                    "b4b4b4",
                    "f0f0f0",
                    "0064c8",
                    "0096a0",
                    "00cf75",
                    "fae6a0",
                ],
            },
        )

    dem = ee.Image("NASA/NASADEM_HGT/001").select("elevation")

    if layer_name == "elevation":
        return (
            dem,
            {
                "min": 0,
                "max": 3000,
                "palette": [
                    "173b8c",
                    "36a6a6",
                    "8bc34a",
                    "d9c27a",
                    "8c5a36",
                    "ffffff",
                ],
            },
        )

    if layer_name == "slope":
        return (
            ee.Terrain.slope(dem),
            {
                "min": 0,
                "max": 45,
                "palette": [
                    "1a9850",
                    "fee08b",
                    "f46d43",
                    "a50026",
                ],
            },
        )

    raise ValueError("Unsupported map layer.")


def get_map_layer(layer_name: str) -> dict:
    """Generate and cache an Earth Engine tile URL."""

    allowed_layers = {
        "ndvi",
        "ndwi",
        "ndbi",
        "sentinel",
        "landcover",
        "elevation",
        "slope",
    }

    if layer_name not in allowed_layers:
        raise ValueError("Unsupported map layer.")

    init_earth_engine()

    with _cache_lock:
        cached = _cache.get(layer_name)

        if cached and time.time() - cached["created"] < CACHE_SECONDS:
            return cached["data"]

    image, visualization = _get_layer_image(layer_name)
    map_info = image.getMapId(visualization)

    tile_url = map_info["tile_fetcher"].url_format

    result = {
        "success": True,
        "layer": layer_name,
        "tile_url": tile_url,
        "attribution": "Google Earth Engine",
    }

    with _cache_lock:
        _cache[layer_name] = {
            "created": time.time(),
            "data": result,
        }

    return result
