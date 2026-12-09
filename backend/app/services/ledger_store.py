import uuid
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.db.models import LedgerEntry, LedgerTransaction
from app.domain.ledger import (
    EntryDirection,
    LedgerEntryDraft,
    LedgerInvariantError,
    build_balanced_transaction,
)


def get_account_balance_kobo(db: Session, account_id: uuid.UUID) -> int:
    """Derives authoritative balance strictly from immutable entries: SUM(CREDIT) - SUM(DEBIT)."""
    signed_sum = func.sum(
        case(
            (LedgerEntry.direction == EntryDirection.CREDIT.value, LedgerEntry.amount_kobo),
            else_=-LedgerEntry.amount_kobo,
        )
    )
    balance = db.scalar(select(signed_sum).where(LedgerEntry.account_id == account_id))
    return int(balance or 0)


def post_double_entry_transaction(
    db: Session,
    *,
    user_id: uuid.UUID,
    idempotency_key: str,
    reference: str,
    tx_type: str,
    description: str,
    drafts: list[LedgerEntryDraft],
    provider_transfer_ref: str | None = None,
) -> LedgerTransaction:
    existing = db.scalar(
        select(LedgerTransaction).where(LedgerTransaction.idempotency_key == idempotency_key)
    )
    if existing:
        return existing

    posted = build_balanced_transaction(
        idempotency_key=idempotency_key,
        reference=reference,
        description=description,
        drafts=drafts,
    )

    tx = LedgerTransaction(
        id=posted.id,
        user_id=user_id,
        idempotency_key=posted.idempotency_key,
        reference=posted.reference,
        tx_type=tx_type,
        status="success",
        description=posted.description,
        provider_transfer_ref=provider_transfer_ref,
    )
    db.add(tx)
    db.flush()

    for entry in posted.entries:
        db.add(
            LedgerEntry(
                id=entry.id,
                transaction_id=tx.id,
                account_id=entry.account_id,
                direction=entry.direction.value,
                amount_kobo=entry.amount_kobo,
            )
        )

    db.flush()
    return tx
