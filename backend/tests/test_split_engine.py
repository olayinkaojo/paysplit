from datetime import datetime, timedelta, timezone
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
    dest_id=None,
    method: AllocationMethod = AllocationMethod.FIXED,
    fixed_kobo: int | None = None,
    pct_bps: int | None = None,
    priority: int = 1,
    status: RuleStatus = RuleStatus.ACTIVE,
    created_at: datetime | None = None,
) -> DomainSplitRule:
    return DomainSplitRule(
        id=uuid4(),
        name=name,
        destination_type=dest_type,
        destination_id=dest_id or uuid4(),
        allocation_method=method,
        fixed_amount_kobo=fixed_kobo,
        percentage_bps=pct_bps,
        priority=priority,
        status=status,
        created_at=created_at or datetime.now(timezone.utc),
    )


def test_brief_600k_salary_split_example():
    inflow = 60_000_000
    t0 = datetime(2026, 12, 1, tzinfo=timezone.utc)

    rules = [
        make_rule(name="Tithe 10%", method=AllocationMethod.PERCENTAGE, pct_bps=1000, priority=1, created_at=t0),
        make_rule(name="Mother", dest_type=DestinationType.BENEFICIARY, fixed_kobo=10_000_000, priority=2, created_at=t0),
        make_rule(name="Brother", dest_type=DestinationType.BENEFICIARY, fixed_kobo=5_000_000, priority=3, created_at=t0),
        make_rule(name="Savings", fixed_kobo=20_000_000, priority=4, created_at=t0),
    ]

    result = compute_split_plan(inflow_kobo=inflow, rules=rules, is_kyc_verified=True)

    assert result.is_valid is True
    assert result.total_allocated_kobo == 41_000_000
    assert result.remainder_kobo == 19_000_000
    assert [a.amount_kobo for a in result.allocations] == [6_000_000, 10_000_000, 5_000_000, 20_000_000]


def test_equal_priority_tie_breaker_uses_created_at():
    t1 = datetime(2026, 12, 1, 10, 0, tzinfo=timezone.utc)
    t2 = t1 + timedelta(minutes=5)

    later_rule = make_rule(name="Created Second", fixed_kobo=1_000_000, priority=2, created_at=t2)
    earlier_rule = make_rule(name="Created First", fixed_kobo=1_000_000, priority=2, created_at=t1)

    result = compute_split_plan(inflow_kobo=5_000_000, rules=[later_rule, earlier_rule], is_kyc_verified=True)
    assert [a.rule_name for a in result.allocations] == ["Created First", "Created Second"]


def test_insufficient_funds_rolls_back_atomically():
    rules = [
        make_rule(name="Rent", fixed_kobo=45_000_000, priority=1),
        make_rule(name="Savings", fixed_kobo=20_000_000, priority=2),
    ]
    result = compute_split_plan(inflow_kobo=50_000_000, rules=rules, is_kyc_verified=True)

    assert result.is_valid is False
    assert result.allocations == []
    assert result.remainder_kobo == 50_000_000
    assert "Insufficient funds" in (result.failure_reason or "")


def test_unverified_kyc_blocks_split_execution():
    rules = [make_rule(name="Savings", fixed_kobo=5_000_000, priority=1)]
    result = compute_split_plan(inflow_kobo=50_000_000, rules=rules, is_kyc_verified=False)

    assert result.is_valid is False
    assert result.allocations == []
    assert "KYC" in (result.failure_reason or "")


def test_rejects_duplicate_rule_for_same_destination():
    dest_id = uuid4()
    existing = [make_rule(dest_id=dest_id, fixed_kobo=5_000_000)]

    with pytest.raises(RuleValidationError, match="already has a split rule"):
        validate_rule_configuration(
            existing_rules=existing,
            candidate_destination_id=dest_id,
            allocation_method=AllocationMethod.FIXED,
            fixed_amount_kobo=2_000_000,
            percentage_bps=None,
            priority=2,
        )
