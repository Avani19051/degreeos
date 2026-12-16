# Edits Emergent made to pre-existing template files

(Snippets as shown in the chat: before -> after)

## /app/backend/lib/authz.py

### Before
```
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyRequest  # noqa: F401  (import guard)
```

### After
```
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError
```

## /app/backend/lib/authz.py

### Before
```

```

### After
```

```

## /app/backend/server.py

### Before
```
# MongoDB connection
from lib.db import client, db, ensure_indexes
```

### After
```
# MongoDB connection
from lib.db import client, db, ensure_indexes

# Emergent-managed Clerk auth (inert until keys exist) + DegreeOS routers.
try:  # launched as `backend.server` (the default)
    from backend.clerk_auth import clerk_router
except ModuleNotFoundError:  # launched from inside backend/ as `server`
    from clerk_auth import clerk_router

from routers import admin, analyses, catalog, clients, me
```

## /app/backend/server.py

### Before
```
# Include the router in the main app
app.include_router(api_router)
```

### After
```
# Mount resource routers onto the /api router, then Clerk's own /api routes.
api_router.include_router(me.router)
api_router.include_router(catalog.router)
api_router.include_router(analyses.router)
api_router.include_router(clients.router)
api_router.include_router(admin.router)
app.include_router(clerk_router)  # /api/clerk/config and /api/__clerk/*

# Include the router in the main app
app.include_router(api_router)
```

## /app/backend/lib/db.py

### Before
```
# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [IndexModel([("timestamp", DESCENDING)], name="timestamp_desc")],
}
```

### After
```
# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [IndexModel([("timestamp", DESCENDING)], name="timestamp_desc")],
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
```
