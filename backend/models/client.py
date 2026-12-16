"""Consultant client models. Every client doc carries tenant_id (the consultant's
user_id) and owner_id, so each consultant's workspace is physically isolated."""

import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class ClientNote(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    text: str
    created_at: datetime


class Client(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    tenant_id: str
    owner_id: str
    name: str
    email: str = ""
    phone: str = ""
    target_field: str = ""
    intake_term: str = ""  # e.g. "Fall 2026"
    status: str = "active"  # active | archived
    notes: list[ClientNote] = []
    created_at: datetime
    updated_at: datetime


class ClientCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = ""
    phone: str = ""
    target_field: str = ""
    intake_term: str = ""


class ClientUpdate(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    target_field: str | None = None
    intake_term: str | None = None
    status: str | None = None


class NoteCreate(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
