from dataclasses import dataclass
from datetime import datetime, timezone
from enum import Enum
from typing import Iterable
from uuid import UUID, uuid4


class EntryDirection(str, Enum):
    DEBIT = "DEBIT"
    CREDIT = "CREDIT"


class AccountCategory(str, Enum):
    PAYIN_CLEARING = "PAYIN_CLEARING"     # System source representing external funds entering PaySplit
    COLLECTION = "COLLECTION"             # User's dedicated salary collection account
    WALLET = "WALLET"                     # User's internal purpose-based savings wallet
    PAYOUT_CLEARING = "PAYOUT_CLEARING"   # System sink representing external bank transfers leaving PaySplit


class LedgerInvariantError(ValueError):
    """Raised when a ledger transaction violates double-entry accounting rules."""


@dataclass(frozen=True)
class LedgerEntryDraft:
    account_id: UUID
    direction: EntryDirection
    amount_kobo: int


@dataclass(frozen=True)
class PostedLedgerEntry:
    id: UUID
    transaction_id: UUID
    account_id: UUID
    direction: EntryDirection
    amount_kobo: int
    created_at: datetime


@dataclass(frozen=True)
class PostedLedgerTransaction:
    id: UUID
    idempotency_key: str
    reference: str
    description: str
    entries: tuple[PostedLedgerEntry, ...]
    created_at: datetime


def build_balanced_transaction(
    *,
    idempotency_key: str,
    reference: str,
    description: str,
    drafts: Iterable[LedgerEntryDraft],
    existing_idempotency_keys: set[str] | None = None,
) -> PostedLedgerTransaction:
    """
    Validates and constructs an immutable, balanced double-entry transaction.
    Invariants enforced:
    1. Idempotency key must be non-empty and not already posted.
    2. At least two entries (one debit, one credit) must exist.
    3. Every entry amount_kobo must be a strictly positive integer (> 0).
    4. Total DEBIT kobo must equal total CREDIT kobo (zero-sum conservation of money).
    """
    if not idempotency_key or not idempotency_key.strip():
        raise LedgerInvariantError("Idempotency key is required.")

    if existing_idempotency_keys and idempotency_key in existing_idempotency_keys:
        raise LedgerInvariantError(f"Duplicate transaction blocked for idempotency_key='{idempotency_key}'.")

    draft_list = list(drafts)
    if len(draft_list) < 2:
        raise LedgerInvariantError("Double-entry transaction requires at least 2 entries.")

    total_debits = 0
    total_credits = 0

    for item in draft_list:
        if not isinstance(item.amount_kobo, int) or isinstance(item.amount_kobo, bool) or item.amount_kobo <= 0:
            raise LedgerInvariantError("Ledger entry amount_kobo must be a positive integer.")
        if item.direction == EntryDirection.DEBIT:
            total_debits += item.amount_kobo
        elif item.direction == EntryDirection.CREDIT:
            total_credits += item.amount_kobo

    if total_debits != total_credits:
        raise LedgerInvariantError(
            f"Unbalanced transaction: total debits ({total_debits}) != total credits ({total_credits})."
        )

    tx_id = uuid4()
    now = datetime.now(timezone.utc)
    posted_entries = tuple(
        PostedLedgerEntry(
            id=uuid4(),
            transaction_id=tx_id,
            account_id=d.account_id,
            direction=d.direction,
            amount_kobo=d.amount_kobo,
            created_at=now,
        )
        for d in draft_list
    )

    return PostedLedgerTransaction(
        id=tx_id,
        idempotency_key=idempotency_key,
        reference=reference,
        description=description,
        entries=posted_entries,
        created_at=now,
    )


def compute_account_balance_kobo(
    account_id: UUID,
    entries: Iterable[PostedLedgerEntry],
) -> int:
    """
    Derives an account's authoritative balance strictly from immutable entries:
    balance = SUM(CREDIT) - SUM(DEBIT).
    """
    balance = 0
    for entry in entries:
        if entry.account_id != account_id:
            continue
        if entry.direction == EntryDirection.CREDIT:
            balance += entry.amount_kobo
        else:
            balance -= entry.amount_kobo
    return balance
