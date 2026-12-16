"""DegreeOS API. Run from backend/: uvicorn server:app --port 8001"""

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.responses import FileResponse, RedirectResponse

from clerk_auth import clerk_router
from lib import llm
from lib.authz import promote_first_admin
from lib.db import IN_MEMORY, client, db, ensure_indexes
from lib.demo_auth import demo_enabled, demo_router, seed_personas
from routers import admin, analyses, catalog, chat, clients, me
from seed import seed_catalog

log = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(_: FastAPI):
    await ensure_indexes()
    await seed_catalog()
    await promote_first_admin()
    if IN_MEMORY:
        log.warning("MONGO_URL is not set: using an in-memory database. Data is lost when the server stops.")
    if problem := llm.problem():
        log.warning("The chat is using its built-in answers. %s", problem)
    if demo_enabled():
        await seed_personas()
        log.warning("Demo sign-in is ON: anyone who can reach this server can sign in as any persona.")
    yield
    if not IN_MEMORY:
        await client.close()


app = FastAPI(title="DegreeOS API", lifespan=lifespan, docs_url="/api/docs", openapi_url="/api/openapi.json")
api_router = APIRouter(prefix="/api")


@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Content-Security-Policy", "frame-ancestors 'none'")  # no other site may frame this one
    return response


@api_router.get("/health")
async def health():
    return {"status": "ok", "programs": await db.programs.count_documents({}), "database": "memory" if IN_MEMORY else "mongodb"}


# Mount resource routers onto the /api router, then Clerk's own /api routes.
api_router.include_router(me.router)
api_router.include_router(catalog.router)
api_router.include_router(analyses.router)
api_router.include_router(chat.router)
api_router.include_router(clients.router)
api_router.include_router(admin.router)
app.include_router(clerk_router)  # /api/clerk/config and /api/__clerk/*
app.include_router(demo_router)
app.include_router(api_router)

# When hosted, one server does both jobs: STATIC_DIR points at the built frontend.
if os.environ.get("STATIC_DIR"):
    site = Path(os.environ["STATIC_DIR"]).resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str):
        if path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        file = (site / path).resolve()
        if file.is_file() and file.is_relative_to(site):
            # Built assets carry a hash in their name, so they never change.
            return FileResponse(file, headers={"Cache-Control": "public, max-age=31536000, immutable"} if path.startswith("assets/") else None)
        if path.startswith("assets/"):
            raise HTTPException(status_code=404, detail="Not found")
        return FileResponse(site / "index.html", headers={"Cache-Control": "no-cache"})
else:

    @app.get("/", include_in_schema=False)
    def local_app():
        """On your own computer the app runs on its own port, so send people who open the backend there."""
        return RedirectResponse("http://localhost:3000")
