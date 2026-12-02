
"""Retrieve a Sentinel-2 raster for a user-selected study area."""
import io
import logging
import zipfile

import ee
import numpy as np
import requests
import rasterio
from rasterio.io import MemoryFile

from services.earth_engine import init_earth_engine

logger = logging.getLogger("geoai")


class AreaImageryError(RuntimeError):
    """Raised when usable Sentinel-2 imagery cannot be retrieved."""


def fetch_area_raster(
    latitude: float,
    longitude: float,
    area_km: float,
    meta: dict,
) -> dict:
    """
    Download the model-compatible Sentinel-2 bands for a square study area.

    Returns band-first raster data plus its geospatial metadata.
    """
    init_earth_engine()

    if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
        raise ValueError("Invalid latitude or longitude.")

    if area_km not in (1, 2, 5):
        raise ValueError("Study area must be 1, 2, or 5 km.")

    half_lat = (area_km * 500) / 111320
    cos_lat = max(abs(np.cos(np.radians(latitude))), 0.01)
    half_lon = (area_km * 500) / (111320 * cos_lat)

    region = ee.Geometry.Rectangle([
        longitude - half_lon,
        latitude - half_lat,
        longitude + half_lon,
        latitude + half_lat,
    ])

    bands = meta["bands"]
    composite = meta["composite"]

    collection = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(region)
        .filterDate(composite["start"], composite["end"])
        .filter(
            ee.Filter.lt(
                "CLOUDY_PIXEL_PERCENTAGE",
                composite["max_cloud_percent"],
            )
        )
        .select(bands)
    )

    if collection.size().getInfo() == 0:
        raise AreaImageryError(
            "No suitable Sentinel-2 imagery was found for this area and date range."
        )

    image = collection.median().divide(10000)

    try:
        download_url = image.getDownloadURL({
            "name": "geoai_study_area",
            "bands": bands,
            "region": region,
            "scale": 10,
            "format": "GEO_TIFF",
            "filePerBand": False,
        })

        response = requests.get(download_url, timeout=120)
        response.raise_for_status()
        content = response.content

        if zipfile.is_zipfile(io.BytesIO(content)):
            with zipfile.ZipFile(io.BytesIO(content)) as archive:
                tif_files = [
                    name for name in archive.namelist()
                    if name.lower().endswith((".tif", ".tiff"))
                ]
                if not tif_files:
                    raise AreaImageryError(
                        "Earth Engine returned a download without a GeoTIFF."
                    )
                content = archive.read(tif_files[0])

        with MemoryFile(content) as memory_file:
            with memory_file.open() as dataset:
                raster = dataset.read().astype(np.float32)

                if raster.shape[0] != len(bands):
                    raise AreaImageryError(
                        "Downloaded raster does not contain the expected bands."
                    )

                if not np.isfinite(raster).all():
                    raise AreaImageryError(
                        "Downloaded imagery contains invalid pixel values."
                    )

                return {
                    "raster": raster,
                    "transform": dataset.transform,
                    "crs": str(dataset.crs),
                    "width": dataset.width,
                    "height": dataset.height,
                    "bands": bands,
                    "bounds": tuple(dataset.bounds),
                }

    except AreaImageryError:
        raise
    except Exception as exc:
        logger.exception("Sentinel-2 area retrieval failed")
        raise AreaImageryError(
            f"Could not retrieve satellite imagery: {exc}"
        ) from exc
