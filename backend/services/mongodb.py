
import os
from datetime import datetime, timezone

from pymongo import MongoClient, DESCENDING
from pymongo.collection import Collection


_client = None


def get_mongodb_client():
    global _client

    if _client is None:
        mongodb_uri = os.getenv("MONGODB_URI")

        if not mongodb_uri:
            raise RuntimeError(
                "MONGODB_URI environment variable is not configured"
            )

        _client = MongoClient(
            mongodb_uri,
            serverSelectionTimeoutMS=5000
        )

    return _client


def get_analysis_collection() -> Collection:
    client = get_mongodb_client()
    database = client["geoai"]
    return database["analysis_records"]


def test_mongodb_connection():
    client = get_mongodb_client()
    client.admin.command("ping")
    return True


def save_analysis(data: dict) -> str:
    collection = get_analysis_collection()

    document = data.copy()
    document["created_at"] = datetime.now(timezone.utc)

    result = collection.insert_one(document)

    return str(result.inserted_id)


def get_recent_analyses(limit: int = 10) -> list:
    collection = get_analysis_collection()

    records = collection.find().sort(
        "created_at", DESCENDING
    ).limit(limit)

    results = []

    for record in records:
        record["_id"] = str(record["_id"])
        results.append(record)

    return results


def get_analysis_history(
    limit: int = 20,
    skip: int = 0,
    analysis_type: str | None = None,
) -> dict:
    """Retrieve completed analysis records, excluding database test entries."""

    collection = get_analysis_collection()

    query = {
        "status": "completed",
        "source_endpoint": {
            "$exists": True,
            "$nin": [None, ""],
        },
        "analysis_type": {
            "$ne": "test",
        },
    }

    if analysis_type:
        query["analysis_type"] = analysis_type

    total = collection.count_documents(query)

    records = collection.find(query).sort(
        "created_at", DESCENDING
    ).skip(skip).limit(limit)

    results = []

    for record in records:
        record["_id"] = str(record["_id"])
        results.append(record)

    return {
        "total": total,
        "records": results,
    }


def get_analysis_statistics() -> dict:
    """Calculate real project statistics from completed analyses."""

    collection = get_analysis_collection()

    query = {
        "status": "completed",
        "source_endpoint": {
            "$exists": True,
            "$nin": [None, ""],
        },
        "analysis_type": {
            "$ne": "test",
        },
    }

    total_analyses = collection.count_documents(query)

    # Count analyses by type.
    type_rows = list(collection.aggregate([
        {"$match": query},
        {
            "$group": {
                "_id": "$analysis_type",
                "count": {"$sum": 1},
            }
        },
        {"$sort": {"count": -1, "_id": 1}},
    ]))

    analysis_type_distribution = [
        {
            "analysis_type": row["_id"] or "unknown",
            "count": row["count"],
        }
        for row in type_rows
    ]

    # Count analyses containing point coordinates.
    coordinate_query = {
        **query,
        "input.latitude": {"$type": "number"},
        "input.longitude": {"$type": "number"},
    }

    coordinate_analyses = collection.count_documents(
        coordinate_query
    )

    # Count unique point-coordinate pairs.
    unique_location_rows = list(collection.aggregate([
        {"$match": coordinate_query},
        {
            "$group": {
                "_id": {
                    "latitude": "$input.latitude",
                    "longitude": "$input.longitude",
                }
            }
        },
        {"$count": "total"},
    ]))

    unique_coordinate_locations = (
        unique_location_rows[0]["total"]
        if unique_location_rows
        else 0
    )

    # Group completed analyses by month.
    monthly_rows = list(collection.aggregate([
        {"$match": query},
        {
            "$addFields": {
                "_created_at_date": {
                    "$convert": {
                        "input": "$created_at",
                        "to": "date",
                        "onError": None,
                        "onNull": None,
                    }
                }
            }
        },
        {
            "$match": {
                "_created_at_date": {"$ne": None}
            }
        },
        {
            "$group": {
                "_id": {
                    "$dateToString": {
                        "format": "%Y-%m",
                        "date": "$_created_at_date",
                        "timezone": "UTC",
                    }
                },
                "count": {"$sum": 1},
            }
        },
        {"$sort": {"_id": 1}},
    ]))

    monthly_activity = [
        {
            "month": row["_id"],
            "count": row["count"],
        }
        for row in monthly_rows
    ]

    # Find the most recent analysis.
    latest_record = collection.find_one(
        query,
        {"created_at": 1},
        sort=[("created_at", DESCENDING)],
    )

    latest_analysis_at = None

    if latest_record:
        created_at = latest_record.get("created_at")

        if isinstance(created_at, datetime):
            latest_analysis_at = created_at.isoformat()
        elif created_at is not None:
            latest_analysis_at = str(created_at)

    return {
        "total_analyses": total_analyses,
        "analysis_types_count": len(type_rows),
        "coordinate_analyses": coordinate_analyses,
        "unique_coordinate_locations": unique_coordinate_locations,
        "latest_analysis_at": latest_analysis_at,
        "analysis_type_distribution": analysis_type_distribution,
        "monthly_activity": monthly_activity,
    }

def get_user_analysis_history(
    user_id: str,
    limit: int = 20,
    skip: int = 0,
    analysis_type: str | None = None,
) -> dict:
    """Retrieve only completed analyses owned by one authenticated user."""

    collection = get_analysis_collection()

    query = {
        "user_id": user_id,
        "status": "completed",
        "source_endpoint": {
            "$exists": True,
            "$nin": [None, ""],
        },
        "analysis_type": {
            "$ne": "test",
        },
    }

    if analysis_type:
        query["analysis_type"] = analysis_type

    total = collection.count_documents(query)

    records = collection.find(query).sort(
        "created_at", DESCENDING
    ).skip(skip).limit(limit)

    results = []

    for record in records:
        record["_id"] = str(record["_id"])
        results.append(record)

    return {
        "total": total,
        "records": results,
    }
