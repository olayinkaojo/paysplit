from uuid import uuid4
import pytest

from app.domain.ledger import (
    EntryDirection,
    LedgerEntryDraft,
    LedgerInvariantError,
    build_balanced_transaction,
    compute_account_balance_kobo,
)


def test_salary_payin_and_split_derive_exact_balances():
    payin_clearing = uuid4()
    collection_acct = uuid4()
    rent_wallet = uuid4()
    payout_clearing = uuid4()

    all_entries = []
    seen_keys: set[str] = set()

    # 1. Salary of NGN 600,000 arrives into user's collection account
    tx_payin = build_balanced_transaction(
        idempotency_key="payin:psk_ref_001",
        reference="PSK-001",
        description="December Salary Pay-In",
        drafts=[
            LedgerEntryDraft(account_id=payin_clearing, direction=EntryDirection.DEBIT, amount_kobo=60_000_000),
            LedgerEntryDraft(account_id=collection_acct, direction=EntryDirection.CREDIT, amount_kobo=60_000_000),
        ],
        existing_idempotency_keys=seen_keys,
    )
    seen_keys.add(tx_payin.idempotency_key)
    all_entries.extend(tx_payin.entries)

    # 2. Split routes NGN 200,000 to Rent Wallet and NGN 150,000 to External Beneficiaries
    tx_split = build_balanced_transaction(
        idempotency_key="split:dep_001",
        reference="SPL-001",
        description="Automated Salary Split",
        drafts=[
            LedgerEntryDraft(account_id=collection_acct, direction=EntryDirection.DEBIT, amount_kobo=35_000_000),
            LedgerEntryDraft(account_id=rent_wallet, direction=EntryDirection.CREDIT, amount_kobo=20_000_000),
            LedgerEntryDraft(account_id=payout_clearing, direction=EntryDirection.CREDIT, amount_kobo=15_000_000),
        ],
        existing_idempotency_keys=seen_keys,
    )
    all_entries.extend(tx_split.entries)

    assert compute_account_balance_kobo(collection_acct, all_entries) == 25_000_000  # NGN 250,000 remainder
    assert compute_account_balance_kobo(rent_wallet, all_entries) == 20_000_000      # NGN 200,000 saved
    assert compute_account_balance_kobo(payout_clearing, all_entries) == 15_000_000  # NGN 150,000 disbursed


def test_rejects_unbalanced_transaction():
    acct_a = uuid4()
    acct_b = uuid4()

    with pytest.raises(LedgerInvariantError, match="Unbalanced transaction"):
        build_balanced_transaction(
            idempotency_key="tx:bad_math",
            reference="BAD-1",
            description="Mismatched debit and credit",
            drafts=[
                LedgerEntryDraft(account_id=acct_a, direction=EntryDirection.DEBIT, amount_kobo=10_000),
                LedgerEntryDraft(account_id=acct_b, direction=EntryDirection.CREDIT, amount_kobo=9_999),
            ],
        )


def test_rejects_duplicate_idempotency_key():
    acct_a = uuid4()
    acct_b = uuid4()

    with pytest.raises(LedgerInvariantError, match="Duplicate transaction blocked"):
        build_balanced_transaction(
            idempotency_key="payin:psk_ref_001",
            reference="PSK-001",
            description="Duplicate webhook retry",
            drafts=[
                LedgerEntryDraft(account_id=acct_a, direction=EntryDirection.DEBIT, amount_kobo=10_000),
                LedgerEntryDraft(account_id=acct_b, direction=EntryDirection.CREDIT, amount_kobo=10_000),
            ],
            existing_idempotency_keys={"payin:psk_ref_001"},
        )


def test_rejects_float_amounts():
    acct_a = uuid4()
    acct_b = uuid4()

    with pytest.raises(LedgerInvariantError, match="positive integer"):
        build_balanced_transaction(
            idempotency_key="tx:float_attempt",
            reference="FLT-1",
            description="Float rejected",
            drafts=[
                LedgerEntryDraft(account_id=acct_a, direction=EntryDirection.DEBIT, amount_kobo=100.50),  # type: ignore
                LedgerEntryDraft(account_id=acct_b, direction=EntryDirection.CREDIT, amount_kobo=100.50),  # type: ignore
            ],
        )
