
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
