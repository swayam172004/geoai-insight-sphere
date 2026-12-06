
import os
from pymongo import MongoClient
from pymongo.collection import Collection

_client = None


def get_mongodb_client():
    global _client

    if _client is None:
        mongodb_uri = os.getenv("MONGODB_URI")

        if not mongodb_uri:
            raise RuntimeError("MONGODB_URI environment variable is not configured")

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
