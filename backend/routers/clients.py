"""Consultant-only client workspace. Every query is scoped to the consultant's
own tenant — one consultant can never see another consultant's clients or
analyses, and unverified applicants get 403 before any data is touched."""

from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument

from lib.authz import audit, require_consultant
from lib.db import db
from models.analysis import Analysis
from models.client import Client, ClientCreate, ClientUpdate, NoteCreate
from routers.analyses import utc_doc

router = APIRouter()


def utc_client(doc: dict) -> dict:
    for key in ("created_at", "updated_at"):
        if doc.get(key) and doc[key].tzinfo is None:
            doc[key] = doc[key].replace(tzinfo=timezone.utc)
    for note in doc.get("notes") or []:
        if note.get("created_at") and note["created_at"].tzinfo is None:
            note["created_at"] = note["created_at"].replace(tzinfo=timezone.utc)
    return doc


@router.get("/clients", response_model=list[Client])
async def list_clients(member: dict = Depends(require_consultant)):
    docs = await db.clients.find({"tenant_id": member["user_id"]}).sort("created_at", -1).to_list(500)
    return [utc_client(d) for d in docs]


@router.post("/clients", response_model=Client)
async def create_client(body: ClientCreate, member: dict = Depends(require_consultant)):
    now = datetime.now(timezone.utc)
    client = Client(tenant_id=member["user_id"], owner_id=member["user_id"],
                    **body.model_dump(), created_at=now, updated_at=now)
    await db.clients.insert_one(client.model_dump())
    await audit(member, "client_created", client.id, client.name)
    return client


@router.get("/clients/{client_id}", response_model=Client)
async def get_client(client_id: str, member: dict = Depends(require_consultant)):
    doc = await db.clients.find_one({"id": client_id, "tenant_id": member["user_id"]}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Client not found")
    return utc_client(doc)


@router.patch("/clients/{client_id}", response_model=Client)
async def update_client(client_id: str, body: ClientUpdate, member: dict = Depends(require_consultant)):
    updates = {k: v for k, v in body.model_dump(exclude_unset=True).items() if v is not None}
    if "status" in updates and updates["status"] not in ("active", "archived"):
        raise HTTPException(status_code=422, detail="status must be active or archived")
    updates["updated_at"] = datetime.now(timezone.utc)
    doc = await db.clients.find_one_and_update(
        {"id": client_id, "tenant_id": member["user_id"]},
        {"$set": updates}, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(status_code=404, detail="Client not found")
    return utc_client(doc)


@router.delete("/clients/{client_id}")
async def delete_client(client_id: str, member: dict = Depends(require_consultant)):
    result = await db.clients.delete_one({"id": client_id, "tenant_id": member["user_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Client not found")
    await audit(member, "client_deleted", client_id)
    return {"deleted": True}


@router.post("/clients/{client_id}/notes", response_model=Client)
async def add_note(client_id: str, body: NoteCreate, member: dict = Depends(require_consultant)):
    note = {"id": str(uuid4()), "text": body.text.strip(), "created_at": datetime.now(timezone.utc)}
    doc = await db.clients.find_one_and_update(
        {"id": client_id, "tenant_id": member["user_id"]},
        {"$push": {"notes": note}, "$set": {"updated_at": datetime.now(timezone.utc)}},
        projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(status_code=404, detail="Client not found")
    return utc_client(doc)


@router.get("/clients/{client_id}/analyses", response_model=list[Analysis])
async def client_analyses(client_id: str, member: dict = Depends(require_consultant)):
    exists = await db.clients.find_one({"id": client_id, "tenant_id": member["user_id"]})
    if not exists:
        raise HTTPException(status_code=404, detail="Client not found")
    docs = await db.analyses.find(
        {"tenant_id": member["user_id"], "client_id": client_id}, {"_id": 0}
    ).sort("created_at", -1).to_list(200)
    return [utc_doc(d) for d in docs]
