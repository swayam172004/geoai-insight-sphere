
"""Run the existing CNN over satellite study areas."""
import numpy as np
from rasterio.features import geometry_mask
from rasterio.transform import xy
from rasterio.warp import transform, transform_geom

from services.area_imagery import (
    fetch_area_raster,
    fetch_geometry_raster,
)
from services.classifier import _load, predict_batch_from_patches


MAX_PATCHES = 64
BATCH_SIZE = 32


def _build_results(area, patches, positions, predictions):
    """Convert model predictions into georeferenced patch results."""
    results = []

    for position, prediction in zip(positions, predictions):
        grid_row, grid_col, row, col = position

        x, y = xy(area["transform"], row, col, offset="center")
        lon_values, lat_values = transform(
            area["crs"],
            "EPSG:4326",
            [x],
            [y],
        )

        results.append({
            "grid_row": grid_row,
            "grid_col": grid_col,
            "latitude": lat_values[0],
            "longitude": lon_values[0],
            **prediction,
        })

    return results


def classify_area(
    latitude: float,
    longitude: float,
    area_km: float,
) -> dict:
    """Retrieve imagery, extract model-sized patches, and classify them."""
    _, meta = _load()

    area = fetch_area_raster(
        latitude=latitude,
        longitude=longitude,
        area_km=area_km,
        meta=meta,
    )

    raster = area["raster"]
    bands = len(meta["bands"])
    patch_size = int(meta["patch_pixels"])
    radius = patch_size // 2

    if raster.shape[0] != bands:
        raise ValueError("Satellite raster has an unexpected number of bands.")

    height, width = raster.shape[1], raster.shape[2]

    if height < patch_size or width < patch_size:
        raise ValueError(
            "The downloaded image is too small for the AI model. "
            "Try a larger study area."
        )

    patches = []
    positions = []

    for grid_row, row in enumerate(
        range(radius, height - radius + 1, patch_size)
    ):
        for grid_col, col in enumerate(
            range(radius, width - radius + 1, patch_size)
        ):
            patch = raster[
                :,
                row - radius:row + radius + 1,
                col - radius:col + radius + 1,
            ]

            if patch.shape != (bands, patch_size, patch_size):
                continue

            if not np.isfinite(patch).all():
                continue

            patches.append(patch)
            positions.append((grid_row, grid_col, row, col))

    if not patches:
        raise ValueError("No valid satellite patches could be extracted.")

    if len(patches) > MAX_PATCHES:
        raise ValueError(
            "This study area produces too many AI patches. "
            "Please select a smaller area."
        )

    predictions = predict_batch_from_patches(
        np.stack(patches),
        batch_size=BATCH_SIZE,
    )

    results = _build_results(area, patches, positions, predictions)

    return {
        "success": True,
        "study_area_km": area_km,
        "center": {
            "latitude": latitude,
            "longitude": longitude,
        },
        "patch_size_pixels": patch_size,
        "patch_count": len(results),
        "raster_dimensions": {
            "width": width,
            "height": height,
        },
        "classes": meta["classes"],
        "model_info": {
            "bands": meta["bands"],
            "composite": (
                f'{meta["composite"]["start"]} to '
                f'{meta["composite"]["end"]}'
            ),
        },
        "results": results,
    }


def classify_geometry(geometry: dict) -> dict:
    """
    Classify only complete model patches inside a selected GeoJSON Polygon.
    """
    _, meta = _load()

    area = fetch_geometry_raster(
        geometry=geometry,
        meta=meta,
    )

    raster = area["raster"]
    bands = len(meta["bands"])
    patch_size = int(meta["patch_pixels"])
    radius = patch_size // 2

    if raster.shape[0] != bands:
        raise ValueError("Satellite raster has an unexpected number of bands.")

    height, width = raster.shape[1], raster.shape[2]

    if height < patch_size or width < patch_size:
        raise ValueError(
            "The selected polygon is too small for the AI model. "
            "Draw a larger study area."
        )

    # Convert the user's GeoJSON boundary into the raster's coordinate system.
    polygon_in_raster_crs = transform_geom(
        "EPSG:4326",
        area["crs"],
        geometry,
    )

    # True means the pixel centre is inside the selected polygon.
    inside_mask = geometry_mask(
        [polygon_in_raster_crs],
        out_shape=(height, width),
        transform=area["transform"],
        invert=True,
        all_touched=False,
    )

    patches = []
    positions = []

    for grid_row, row in enumerate(
        range(radius, height - radius + 1, patch_size)
    ):
        for grid_col, col in enumerate(
            range(radius, width - radius + 1, patch_size)
        ):
            row_start = row - radius
            row_end = row + radius + 1
            col_start = col - radius
            col_end = col + radius + 1

            patch = raster[:, row_start:row_end, col_start:col_end]
            patch_mask = inside_mask[
                row_start:row_end,
                col_start:col_end,
            ]

            if patch.shape != (bands, patch_size, patch_size):
                continue

            # Exclude patches that cross or extend beyond the polygon.
            if not patch_mask.all():
                continue

            if not np.isfinite(patch).all():
                continue

            patches.append(patch)
            positions.append((grid_row, grid_col, row, col))

    if not patches:
        raise ValueError(
            "No complete AI patches fit inside this polygon. "
            "Please draw a larger area or adjust its boundary."
        )

    if len(patches) > MAX_PATCHES:
        raise ValueError(
            "This polygon produces too many AI patches. "
            "Please select an area of 5 km² or less."
        )

    predictions = predict_batch_from_patches(
        np.stack(patches),
        batch_size=BATCH_SIZE,
    )

    results = _build_results(area, patches, positions, predictions)

    return {
        "success": True,
        "study_area_km2": area["study_area_km2"],
        "center": area["center"],
        "geometry": geometry,
        "patch_size_pixels": patch_size,
        "patch_count": len(results),
        "raster_dimensions": {
            "width": width,
            "height": height,
        },
        "classes": meta["classes"],
        "model_info": {
            "bands": meta["bands"],
            "composite": (
                f'{meta["composite"]["start"]} to '
                f'{meta["composite"]["end"]}'
            ),
        },
        "results": results,
    }
