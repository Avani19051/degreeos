"""Consultant client models. Every client doc carries tenant_id (the consultant's
user_id) and owner_id, so each consultant's workspace is physically isolated."""

import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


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
    name: Name
    email: Short = ""
    phone: Phone = ""
    target_field: Short = ""
    intake_term: Short = ""


class ClientUpdate(BaseModel):
    name: Name | None = None
    email: Short | None = None
    phone: Phone | None = None
    target_field: Short | None = None
    intake_term: Short | None = None
    status: Literal["active", "archived"] | None = None


class NoteCreate(BaseModel):
    text: Note
