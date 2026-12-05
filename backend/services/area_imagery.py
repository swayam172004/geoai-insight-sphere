
"""Retrieve Sentinel-2 rasters for user-selected study areas."""
import io
import logging
import zipfile

import ee
import numpy as np
import requests
from rasterio.io import MemoryFile

from services.earth_engine import init_earth_engine

logger = logging.getLogger("geoai")


class AreaImageryError(RuntimeError):
    """Raised when usable Sentinel-2 imagery cannot be retrieved."""


def _download_raster(image, region, bands, name):
    """Download an Earth Engine image and return its raster data."""
    download_url = image.getDownloadURL({
        "name": name,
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
                item for item in archive.namelist()
                if item.lower().endswith((".tif", ".tiff"))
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


def _sentinel_collection(region, meta):
    """Build the model-compatible Sentinel-2 image composite."""
    composite = meta["composite"]
    bands = meta["bands"]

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

    return collection.median().divide(10000)


def fetch_area_raster(
    latitude: float,
    longitude: float,
    area_km: float,
    meta: dict,
) -> dict:
    """
    Download model-compatible Sentinel-2 bands for a square study area.

    This existing function is retained for the AI Prediction workflow.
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

    try:
        image = _sentinel_collection(region, meta)
        return _download_raster(
            image,
            region,
            meta["bands"],
            "geoai_study_area",
        )
    except (AreaImageryError, ValueError):
        raise
    except Exception as exc:
        logger.exception("Sentinel-2 area retrieval failed")
        raise AreaImageryError(
            f"Could not retrieve satellite imagery: {exc}"
        ) from exc


def fetch_geometry_raster(geometry: dict, meta: dict) -> dict:
    """
    Retrieve Sentinel-2 imagery covering a GeoJSON Polygon.

    The raster covers the polygon's bounding rectangle. The classifier
    will use the original polygon geometry to exclude pixels outside
    the user's selected boundary.
    """
    init_earth_engine()

    if not isinstance(geometry, dict) or geometry.get("type") != "Polygon":
        raise ValueError("The selected study area must be a GeoJSON Polygon.")

    coordinates = geometry.get("coordinates")

    if not isinstance(coordinates, list) or not coordinates:
        raise ValueError("The polygon has no coordinates.")

    all_points = []

    for ring in coordinates:
        if not isinstance(ring, list) or len(ring) < 4:
            raise ValueError("Each polygon ring must contain at least four points.")

        if ring[0] != ring[-1]:
            raise ValueError("Polygon rings must be closed.")

        for point in ring:
            if (
                not isinstance(point, (list, tuple))
                or len(point) < 2
            ):
                raise ValueError("Invalid polygon coordinate.")

            longitude, latitude = point[0], point[1]

            if (
                not isinstance(longitude, (int, float))
                or not isinstance(latitude, (int, float))
                or not np.isfinite(longitude)
                or not np.isfinite(latitude)
                or not -180 <= longitude <= 180
                or not -90 <= latitude <= 90
            ):
                raise ValueError("Polygon contains an invalid coordinate.")

            all_points.append((longitude, latitude))

    longitudes = [point[0] for point in all_points]
    latitudes = [point[1] for point in all_points]

    min_lon, max_lon = min(longitudes), max(longitudes)
    min_lat, max_lat = min(latitudes), max(latitudes)

    if max_lon - min_lon > 180:
        raise ValueError("Polygons crossing the international date line are not supported.")

    if max_lon == min_lon or max_lat == min_lat:
        raise ValueError("The selected polygon has no measurable area.")

    try:
        ee_geometry = ee.Geometry(geometry)

        area_m2 = ee_geometry.area(maxError=1).getInfo()

        if not area_m2 or area_m2 <= 0:
            raise ValueError("The selected polygon has no measurable area.")

        if area_m2 > 5_000_000:
            raise ValueError(
                "The selected area is larger than 5 km². "
                "Please draw a smaller study area."
            )

        # Download the bounding rectangle; the classifier will mask
        # all pixels outside the original polygon.
        download_region = ee.Geometry.Rectangle([
            min_lon,
            min_lat,
            max_lon,
            max_lat,
        ])

        image = _sentinel_collection(ee_geometry, meta)

        result = _download_raster(
            image,
            download_region,
            meta["bands"],
            "geoai_polygon_study_area",
        )

        result["study_area_km2"] = area_m2 / 1_000_000
        result["geometry"] = geometry
        result["center"] = {
            "latitude": (min_lat + max_lat) / 2,
            "longitude": (min_lon + max_lon) / 2,
        }

        return result

    except (AreaImageryError, ValueError):
        raise
    except Exception as exc:
        logger.exception("Sentinel-2 polygon imagery retrieval failed")
        raise AreaImageryError(
            f"Could not retrieve satellite imagery for the selected polygon: {exc}"
        ) from exc
