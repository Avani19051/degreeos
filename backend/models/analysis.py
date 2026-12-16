"""Analysis models: the input/output contract of the finance engine and the
saved-analysis document (tenant-stamped at write time, never from the body)."""

import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from lib.finance import (
    Affordability,
    AnalysisInput,
    AnalysisOutput,
    AssumptionNote,
    CostLine,
    FormulaLine,
    FundingOut,
    LoanOut,
    RoiOut,
    ScenarioResult,
    YearRow,
)
from models.catalog import MetaBlock

__all__ = [
    "Affordability", "Analysis", "AnalysisInput", "AnalysisOutput", "AssumptionNote",
    "CostLine", "FormulaLine", "FundingOut", "LoanOut", "RoiOut", "SaveAnalysisRequest",
    "ScenarioResult", "YearRow",
]


class SaveAnalysisRequest(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    program_id: str
    client_id: str | None = None
    inputs: AnalysisInput


class Analysis(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    tenant_id: str
    owner_id: str
    client_id: str | None = None
    client_name: str | None = None
    title: str
    program_id: str
    program_name: str = ""
    university_name: str = ""
    inputs: AnalysisInput
    outputs: AnalysisOutput
    meta: MetaBlock = Field(default_factory=MetaBlock)
    created_at: datetime
