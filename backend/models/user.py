"""User/profile models: what /api/me returns and what the admin surfaces accept."""

from pydantic import BaseModel


class Me(BaseModel):
    user_id: str
    email: str = ""
    name: str = ""
    role: str
    verification_status: str = "none"  # none | pending | approved | rejected | suspended | revoked
    requested_role: str | None = None
    agency_name: str = ""
    role_chosen: bool = False


class PathwayIn(BaseModel):
    role: str  # student | sponsor | consultant
    agency_name: str = ""


class RoleIn(BaseModel):
    role: str


class DecisionIn(BaseModel):
    decision: str  # approve | reject | suspend | revoke
    note: str = ""
