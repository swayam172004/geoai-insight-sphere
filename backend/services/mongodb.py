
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
