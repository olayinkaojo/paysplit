from datetime import datetime, timezone
from uuid import uuid4
import pytest

from app.domain.models import (
    AllocationMethod,
    DestinationType,
    DomainSplitRule,
    RuleStatus,
)
from app.domain.split_engine import (
    RuleValidationError,
    compute_split_plan,
    validate_rule_configuration,
)


def make_rule(
    *,
    name: str = "Test Rule",
    dest_type: DestinationType = DestinationType.WALLET,
    method: AllocationMethod = AllocationMethod.FIXED,
    fixed_kobo: int | None = None,
    pct_bps: int | None = None,
    priority: int = 1,
    status: RuleStatus = RuleStatus.ACTIVE,
) -> DomainSplitRule:
    return DomainSplitRule(
        id=uuid4(),
        name=name,
        destination_type=dest_type,
        destination_id=uuid4(),
        allocation_method=method,
        fixed_amount_kobo=fixed_kobo,
        percentage_bps=pct_bps,
        priority=priority,
        status=status,
        created_at=datetime.now(timezone.utc),
    )


def test_computes_mixed_fixed_and_percentage_split_by_priority():
    rent = make_rule(name="Rent", method=AllocationMethod.FIXED, fixed_kobo=20_000_00, priority=1)
    tax = make_rule(name="Tax 10%", method=AllocationMethod.PERCENTAGE, pct_bps=1000, priority=2)
    paused = make_rule(
        name="Paused Trip",
        method=AllocationMethod.FIXED,
        fixed_kobo=10_000_00,
        priority=3,
        status=RuleStatus.PAUSED,
    )

    # Inflow: ₦85,000.00 (8,500,000 kobo)
    # Rent = ₦20,000.00, Tax (10% of 85k) = ₦8,500.00, Paused = skipped
    # Remainder = ₦56,500.00
    plan = compute_split_plan(
        inflow_kobo=85_000_00,
        rules=[tax, paused, rent],
        is_kyc_verified=True,
    )

    assert plan.is_valid is True
    assert [a.rule_name for a in plan.allocations] == ["Rent", "Tax 10%"]
    assert plan.total_allocated_kobo == 28_500_00
    assert plan.remainder_kobo == 56_500_00


def test_blocks_split_when_unverified_kyc():
    rule = make_rule(method=AllocationMethod.FIXED, fixed_kobo=5_000_00)
    plan = compute_split_plan(inflow_kobo=50_000_00, rules=[rule], is_kyc_verified=False)

    assert plan.is_valid is False
    assert "KYC verification" in (plan.failure_reason or "")
    assert plan.allocations == []


def test_rejects_split_when_allocations_exceed_inflow():
    rule = make_rule(method=AllocationMethod.FIXED, fixed_kobo=60_000_00)
    plan = compute_split_plan(inflow_kobo=50_000_00, rules=[rule], is_kyc_verified=True)

    assert plan.is_valid is False
    assert "Insufficient funds" in (plan.failure_reason or "")


def test_rule_validation_prevents_over_100_percent_and_duplicate_destinations():
    existing = make_rule(method=AllocationMethod.PERCENTAGE, pct_bps=7500, priority=1)

    with pytest.raises(RuleValidationError, match="already has a split rule"):
        validate_rule_configuration(
            existing_rules=[existing],
            candidate_destination_id=existing.destination_id,
            allocation_method=AllocationMethod.FIXED,
            fixed_amount_kobo=10_000,
            percentage_bps=None,
            priority=2,
        )

    with pytest.raises(RuleValidationError, match="cannot exceed 100%"):
        validate_rule_configuration(
            existing_rules=[existing],
            candidate_destination_id=uuid4(),
            allocation_method=AllocationMethod.PERCENTAGE,
            fixed_amount_kobo=None,
            percentage_bps=3000,
            priority=2,
        )
