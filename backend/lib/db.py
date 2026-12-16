"""Database handle and indexes.

MONGO_URL set: real MongoDB. Not set: an in-memory stand-in for local trials, which forgets
everything when the server stops. Production (live Clerk keys) refuses to start without MONGO_URL.
"""

import os
from pathlib import Path

from dotenv import load_dotenv
from pymongo import ASCENDING, DESCENDING, AsyncMongoClient, IndexModel

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

MONGO_URL = os.environ.get("MONGO_URL", "")
IN_MEMORY = not MONGO_URL

if IN_MEMORY:
    if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_"):
        raise RuntimeError("Set MONGO_URL: the in-memory database is for local trials only")
    from mongomock_motor import AsyncMongoMockClient

    client = AsyncMongoMockClient()
else:
    client = AsyncMongoClient(MONGO_URL, serverSelectionTimeoutMS=5000)

db = client[os.environ.get("DB_NAME", "degreeos")]

# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "users": [
        IndexModel([("user_id", ASCENDING)], name="user_id", unique=True),
        IndexModel([("verification_status", ASCENDING), ("created_at", DESCENDING)], name="verification_created"),
        IndexModel([("role", ASCENDING)], name="role"),
    ],
    "universities": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("key", ASCENDING)], name="key_unique", unique=True),
        IndexModel([("ranking", ASCENDING)], name="ranking_asc"),
    ],
    "programs": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("key", ASCENDING)], name="key_unique", unique=True),
        IndexModel([("university_id", ASCENDING)], name="university_id"),
        IndexModel([("field", ASCENDING), ("tuition_total_usd", ASCENDING)], name="field_tuition"),
        IndexModel([("avg_starting_salary_usd", DESCENDING)], name="salary_desc"),
    ],
    "clients": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("tenant_id", ASCENDING), ("created_at", DESCENDING)], name="tenant_created"),
    ],
    "analyses": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("tenant_id", ASCENDING), ("created_at", DESCENDING)], name="tenant_created"),
        IndexModel([("client_id", ASCENDING)], name="client_id"),
    ],
    "audit_log": [IndexModel([("created_at", DESCENDING)], name="created_desc")],
}


async def ensure_indexes() -> None:
    for collection, indexes in INDEXES.items():
        await db[collection].create_indexes(indexes)
