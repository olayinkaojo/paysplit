from datetime import datetime
from typing import Iterable
from uuid import UUID

from app.domain.models import (
    AllocationMethod,
    DomainSplitRule,
    PlannedAllocation,
    RuleStatus,
    SplitPlanResult,
)

MAX_BPS = 10_000  # 100.00%


class RuleValidationError(ValueError):
    """Raised when a split rule configuration violates domain invariants."""


def validate_rule_configuration(
    existing_rules: Iterable[DomainSplitRule],
    candidate_destination_id: UUID,
    allocation_method: AllocationMethod,
    fixed_amount_kobo: int | None,
    percentage_bps: int | None,
    priority: int,
    editing_rule_id: UUID | None = None,
) -> None:
    if not (1 <= priority <= 10):
        raise RuleValidationError("Priority must be between 1 and 10.")

    if allocation_method == AllocationMethod.FIXED:
        if fixed_amount_kobo is None or fixed_amount_kobo <= 0:
            raise RuleValidationError("Fixed amount must be greater than 0 kobo.")
    elif allocation_method == AllocationMethod.PERCENTAGE:
        if percentage_bps is None or not (1 <= percentage_bps <= MAX_BPS):
            raise RuleValidationError("Percentage must be between 0.01% (1 bps) and 100% (10000 bps).")

    total_bps = percentage_bps if allocation_method == AllocationMethod.PERCENTAGE else 0

    for rule in existing_rules:
        if editing_rule_id and rule.id == editing_rule_id:
            continue

        if rule.destination_id == candidate_destination_id:
            raise RuleValidationError(
                "This destination already has a split rule. Reconfigure the existing rule instead."
            )

        if rule.allocation_method == AllocationMethod.PERCENTAGE and rule.percentage_bps:
            total_bps += rule.percentage_bps

    if total_bps > MAX_BPS:
        raise RuleValidationError(
            f"Total percentage allocations ({total_bps / 100:.2f}%) cannot exceed 100%."
        )


def compute_split_plan(
    inflow_kobo: int,
    rules: Iterable[DomainSplitRule],
    is_kyc_verified: bool,
) -> SplitPlanResult:
    if inflow_kobo <= 0:
        return SplitPlanResult(
            is_valid=False,
            inflow_kobo=inflow_kobo,
            total_allocated_kobo=0,
            remainder_kobo=max(inflow_kobo, 0),
            allocations=[],
            failure_reason="Salary inflow must be greater than zero.",
        )

    if not is_kyc_verified:
        return SplitPlanResult(
            is_valid=False,
            inflow_kobo=inflow_kobo,
            total_allocated_kobo=0,
            remainder_kobo=inflow_kobo,
            allocations=[],
            failure_reason="KYC verification is required before executing split rules.",
        )

    active_rules = [r for r in rules if r.status == RuleStatus.ACTIVE]
    sorted_rules = sorted(
        active_rules,
        key=lambda r: (r.priority, r.created_at or datetime.min),
    )

    allocations: list[PlannedAllocation] = []
    total_allocated_kobo = 0

    for rule in sorted_rules:
        if rule.allocation_method == AllocationMethod.FIXED:
            amount_kobo = rule.fixed_amount_kobo or 0
        else:
            amount_kobo = (inflow_kobo * (rule.percentage_bps or 0)) // MAX_BPS

        if amount_kobo <= 0:
            continue

        total_allocated_kobo += amount_kobo
        allocations.append(
            PlannedAllocation(
                rule_id=rule.id,
                rule_name=rule.name,
                destination_type=rule.destination_type,
                destination_id=rule.destination_id,
                amount_kobo=amount_kobo,
                priority=rule.priority,
            )
        )

    if total_allocated_kobo > inflow_kobo:
        return SplitPlanResult(
            is_valid=False,
            inflow_kobo=inflow_kobo,
            total_allocated_kobo=total_allocated_kobo,
            remainder_kobo=inflow_kobo,
            allocations=[],
            failure_reason=(
                f"Insufficient funds: rules require {total_allocated_kobo} kobo "
                f"but confirmed inflow is {inflow_kobo} kobo."
            ),
        )

    return SplitPlanResult(
        is_valid=True,
        inflow_kobo=inflow_kobo,
        total_allocated_kobo=total_allocated_kobo,
        remainder_kobo=inflow_kobo - total_allocated_kobo,
        allocations=allocations,
    )
