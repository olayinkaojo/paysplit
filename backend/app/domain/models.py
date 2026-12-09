from dataclasses import dataclass
from datetime import datetime
from enum import Enum
from typing import Optional
from uuid import UUID


class DestinationType(str, Enum):
    WALLET = "WALLET"
    BENEFICIARY = "BENEFICIARY"


class AllocationMethod(str, Enum):
    FIXED = "FIXED"
    PERCENTAGE = "PERCENTAGE"


class RuleStatus(str, Enum):
    DRAFT = "DRAFT"
    ACTIVE = "ACTIVE"
    PAUSED = "PAUSED"


@dataclass(frozen=True)
class DomainSplitRule:
    id: UUID
    name: str
    destination_type: DestinationType
    destination_id: UUID
    allocation_method: AllocationMethod
    fixed_amount_kobo: Optional[int]  # Used when method == FIXED
    percentage_bps: Optional[int]     # Used when method == PERCENTAGE (1000 = 10.00%)
    priority: int                     # 1 (highest) to 10 (lowest)
    status: RuleStatus
    created_at: datetime


@dataclass(frozen=True)
class PlannedAllocation:
    rule_id: UUID
    rule_name: str
    destination_type: DestinationType
    destination_id: UUID
    amount_kobo: int
    priority: int


@dataclass(frozen=True)
class SplitPlanResult:
    is_valid: bool
    inflow_kobo: int
    total_allocated_kobo: int
    remainder_kobo: int
    allocations: list[PlannedAllocation]
    failure_reason: Optional[str] = None
