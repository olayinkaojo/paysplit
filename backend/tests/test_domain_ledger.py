from uuid import uuid4
import pytest

from app.domain.ledger import (
    EntryDirection,
    LedgerEntryDraft,
    LedgerInvariantError,
    build_balanced_transaction,
    compute_account_balance_kobo,
)


def test_balanced_double_entry_transaction_and_balance():
    clearing_id = uuid4()
    salary_acct_id = uuid4()
    rent_wallet_id = uuid4()

    tx1 = build_balanced_transaction(
        idempotency_key="payin_001",
        reference="SAL-001",
        description="Monthly Salary Deposit",
        drafts=[
            LedgerEntryDraft(clearing_id, EntryDirection.DEBIT, 50_000_00),
            LedgerEntryDraft(salary_acct_id, EntryDirection.CREDIT, 50_000_00),
        ],
    )

    tx2 = build_balanced_transaction(
        idempotency_key="split_001",
        reference="SPL-001",
        description="Rent Allocation",
        drafts=[
            LedgerEntryDraft(salary_acct_id, EntryDirection.DEBIT, 15_000_00),
            LedgerEntryDraft(rent_wallet_id, EntryDirection.CREDIT, 15_000_00),
        ],
    )

    all_entries = [*tx1.entries, *tx2.entries]
    assert compute_account_balance_kobo(salary_acct_id, all_entries) == 35_000_00
    assert compute_account_balance_kobo(rent_wallet_id, all_entries) == 15_000_00
    assert compute_account_balance_kobo(clearing_id, all_entries) == -50_000_00


def test_rejects_unbalanced_debits_and_credits():
    with pytest.raises(LedgerInvariantError, match="Unbalanced transaction"):
        build_balanced_transaction(
            idempotency_key="unbalanced_001",
            reference="ERR-001",
            description="Mismatched entries",
            drafts=[
                LedgerEntryDraft(uuid4(), EntryDirection.DEBIT, 10_000),
                LedgerEntryDraft(uuid4(), EntryDirection.CREDIT, 9_999),
            ],
        )


def test_blocks_duplicate_idempotency_key():
    with pytest.raises(LedgerInvariantError, match="Duplicate transaction blocked"):
        build_balanced_transaction(
            idempotency_key="dup_key_123",
            reference="DUP-001",
            description="Replay attempt",
            drafts=[
                LedgerEntryDraft(uuid4(), EntryDirection.DEBIT, 5_000),
                LedgerEntryDraft(uuid4(), EntryDirection.CREDIT, 5_000),
            ],
            existing_idempotency_keys={"dup_key_123"},
        )


@pytest.mark.parametrize("bad_amount", [0, -500, 100.5, True, "1000"])
def test_rejects_invalid_kobo_amounts(bad_amount):
    with pytest.raises(LedgerInvariantError, match="positive integer"):
        build_balanced_transaction(
            idempotency_key="bad_amt_001",
            reference="ERR-002",
            description="Invalid amount type",
            drafts=[
                LedgerEntryDraft(uuid4(), EntryDirection.DEBIT, bad_amount),  # type: ignore[arg-type]
                LedgerEntryDraft(uuid4(), EntryDirection.CREDIT, 1000),
            ],
        )
