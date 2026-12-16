"""Catalog models: universities, programs, and the data-provenance block
carried by every record so demo data is never mistaken for verified data."""

import uuid

from pydantic import BaseModel, Field


class MetaBlock(BaseModel):
    source: str = "DegreeOS Illustrative Demo Model"
    academic_year: str = "2025-26"
    currency: str = "USD"
    verification: str = "demo"  # demo | imported | sourced | verified


class SourceLink(BaseModel):
    title: str
    url: str


UNRANKED = 999


class University(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    city: str
    state: str
    type: str  # public | private
    ranking: int
    acceptance_rate: float | None = None  # None: not published
    meta: MetaBlock = Field(default_factory=MetaBlock)


class Program(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    university_id: str
    university_name: str = ""
    city: str = ""
    state: str = ""
    uni_type: str = ""
    ranking: int = 0
    name: str
    field: str
    degree: str = "MS"
    duration_months: int
    tuition_total_usd: float
    living_monthly_usd: float
    avg_starting_salary_usd: float
    placement_rate: float | None = None  # None: not published
    stem_designated: bool = True
    health_insurance_annual_usd: float | None = None  # None: use the planner's default
    salary_note: str = ""  # whose salary this is, when it is not the program's own graduates
    notes: list[str] = []
    sources: list[SourceLink] = []
    meta: MetaBlock = Field(default_factory=MetaBlock)


class ProgramList(BaseModel):
    items: list[Program]
    total: int


class UniversityDetail(BaseModel):
    university: University
    programs: list[Program]


class DataSource(BaseModel):
    name: str
    kind: str
    status: str  # active | planned
    note: str
