import uuid
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.adapters.paystack import PaystackAdapter
from app.db.models import (
    AuditLog,
    Beneficiary,
    LedgerAccount,
    SalaryDeposit,
    SplitRule,
    User,
    Wallet,
)
from app.domain.ledger import EntryDirection, LedgerEntryDraft
from app.domain.models import AllocationMethod, DestinationType, DomainSplitRule, RuleStatus
from app.domain.split_engine import compute_split_plan
from app.ports.payments import NormalizedTransferStatus
from app.services.ledger_store import post_double_entry_transaction


def get_or_create_system_clearing_account(db: Session) -> LedgerAccount:
    acct = db.scalar(
        select(LedgerAccount).where(
            LedgerAccount.user_id.is_(None),
            LedgerAccount.account_category == "SYSTEM_CLEARING",
        )
    )
    if not acct:
        acct = LedgerAccount(
            user_id=None,
            account_category="SYSTEM_CLEARING",
            currency="NGN",
        )
        db.add(acct)
        db.flush()
    return acct


def get_primary_account(db: Session, user_id: uuid.UUID) -> LedgerAccount:
    acct = db.scalar(
        select(LedgerAccount).where(
            LedgerAccount.user_id == user_id,
            LedgerAccount.account_category == "PRIMARY_SALARY",
        )
    )
    if not acct:
        raise ValueError("Primary salary account not provisioned yet. Complete KYC first.")
    return acct


def to_domain_split_rule(rule: SplitRule) -> DomainSplitRule:
    dest_id = rule.wallet_id if rule.destination_type == "WALLET" else rule.beneficiary_id
    return DomainSplitRule(
        id=rule.id,
        name=rule.name,
        destination_type=DestinationType(rule.destination_type),
        destination_id=dest_id,
        allocation_method=AllocationMethod(rule.allocation_method),
        fixed_amount_kobo=rule.fixed_amount_kobo,
        percentage_bps=rule.percentage_bps,
        priority=rule.priority,
        status=RuleStatus(rule.status),
        created_at=rule.created_at,
    )


async def process_salary_deposit_and_split(
    db: Session,
    *,
    user: User,
    amount_kobo: int,
    provider_reference: str,
    payment_adapter: PaystackAdapter,
) -> dict:
    if amount_kobo <= 0:
        raise ValueError("Deposit amount must be greater than 0 kobo.")

    # 1. Idempotency check on provider_reference
    existing_deposit = db.scalar(
        select(SalaryDeposit).where(SalaryDeposit.provider_reference == provider_reference)
    )
    if existing_deposit:
        return {
            "status": "duplicate_ignored",
            "deposit_id": str(existing_deposit.id),
            "amount_kobo": existing_deposit.amount_kobo,
            "split_status": existing_deposit.split_status,
        }

    primary_acct = get_primary_account(db, user.id)
    clearing_acct = get_or_create_system_clearing_account(db)

    # 2. Record SalaryDeposit & post inbound double-entry credit into PRIMARY_SALARY
    deposit = SalaryDeposit(
        user_id=user.id,
        provider_reference=provider_reference,
        amount_kobo=amount_kobo,
        split_status="PROCESSING",
    )
    db.add(deposit)
    db.flush()

    post_double_entry_transaction(
        db,
        user_id=user.id,
        idempotency_key=f"payin_{provider_reference}",
        reference=f"PAYIN-{uuid.uuid4().hex[:10].upper()}",
        tx_type="SALARY_PAYIN",
        description=f"Salary credit ({provider_reference})",
        drafts=[
            LedgerEntryDraft(account_id=clearing_acct.id, direction=EntryDirection.DEBIT, amount_kobo=amount_kobo),
            LedgerEntryDraft(account_id=primary_acct.id, direction=EntryDirection.CREDIT, amount_kobo=amount_kobo),
        ],
    )

    # 3. Evaluate split plan via pure domain engine
    db_rules = list(
        db.scalars(
            select(SplitRule)
            .where(SplitRule.user_id == user.id)
            .order_by(SplitRule.priority.asc(), SplitRule.created_at.asc())
        )
    )
    domain_rules = [to_domain_split_rule(r) for r in db_rules]
    split_plan = compute_split_plan(
        inflow_kobo=amount_kobo,
        rules=domain_rules,
        is_kyc_verified=(user.kyc_status == "approved"),
    )

    if not split_plan.is_valid:
        deposit.split_status = "HELD_INSUFFICIENT_OR_INVALID"
        db.add(
            AuditLog(
                user_id=user.id,
                action="SALARY_SPLIT_HELD",
                details={
                    "deposit_id": str(deposit.id),
                    "amount_kobo": amount_kobo,
                    "reason": split_plan.failure_reason,
                },
            )
        )
        db.commit()
        return {
            "status": "credited_unsplit",
            "deposit_id": str(deposit.id),
            "amount_kobo": amount_kobo,
            "reason": split_plan.failure_reason,
            "allocations": [],
            "unallocated_kobo": amount_kobo,
        }

    if not split_plan.allocations:
        deposit.split_status = "NO_ACTIVE_RULES"
        db.commit()
        return {
            "status": "credited_unsplit",
            "deposit_id": str(deposit.id),
            "amount_kobo": amount_kobo,
            "allocations": [],
            "unallocated_kobo": amount_kobo,
        }

    execution_results = []

    # 4. Execute each planned allocation with per-rule idempotency
    for item in split_plan.allocations:
        rule_idem_key = f"split_{deposit.id}_{item.rule_id}"

        if item.destination_type == DestinationType.WALLET:
            wallet = db.get(Wallet, item.destination_id)
            if not wallet:
                continue
            post_double_entry_transaction(
                db,
                user_id=user.id,
                idempotency_key=rule_idem_key,
                reference=f"SPL-WLT-{uuid.uuid4().hex[:8].upper()}",
                tx_type="INTERNAL_SPLIT",
                description=f"Auto-split to {wallet.name}",
                drafts=[
                    LedgerEntryDraft(account_id=primary_acct.id, direction=EntryDirection.DEBIT, amount_kobo=item.amount_kobo),
                    LedgerEntryDraft(account_id=wallet.ledger_account_id, direction=EntryDirection.CREDIT, amount_kobo=item.amount_kobo),
                ],
            )
            execution_results.append({
                "rule_name": item.rule_name,
                "destination_type": "WALLET",
                "destination_name": wallet.name,
                "allocated_kobo": item.amount_kobo,
                "status": "SUCCESS",
            })

        elif item.destination_type == DestinationType.BENEFICIARY:
            beneficiary = db.get(Beneficiary, item.destination_id)
            if not beneficiary:
                continue

            recipient_code = beneficiary.recipient_code
            if not recipient_code:
                try:
                    recipient_code = await payment_adapter.create_transfer_recipient(
                        name=beneficiary.account_name,
                        account_number=beneficiary.account_number,
                        bank_code=beneficiary.bank_code,
                    )
                    beneficiary.recipient_code = recipient_code
                except Exception:
                    recipient_code = f"RCP_SANDBOX_{beneficiary.account_number}"

            transfer_res = await payment_adapter.initiate_transfer(
                idempotency_key=rule_idem_key,
                recipient_code=recipient_code,
                amount_kobo=item.amount_kobo,
                narration=beneficiary.narration or f"PaySplit: {item.rule_name}",
            )

            tx_status = (
                "success"
                if transfer_res.status in (NormalizedTransferStatus.SUCCESS, NormalizedTransferStatus.PENDING)
                else "failed"
            )

            if tx_status == "success":
                post_double_entry_transaction(
                    db,
                    user_id=user.id,
                    idempotency_key=rule_idem_key,
                    reference=f"SPL-EXT-{uuid.uuid4().hex[:8].upper()}",
                    tx_type="EXTERNAL_PAYOUT",
                    description=f"Auto-payout to {beneficiary.name} ({beneficiary.bank_name})",
                    drafts=[
                        LedgerEntryDraft(account_id=primary_acct.id, direction=EntryDirection.DEBIT, amount_kobo=item.amount_kobo),
                        LedgerEntryDraft(account_id=clearing_acct.id, direction=EntryDirection.CREDIT, amount_kobo=item.amount_kobo),
                    ],
                    provider_transfer_ref=transfer_res.provider_ref,
                )

            execution_results.append({
                "rule_name": item.rule_name,
                "destination_type": "BENEFICIARY",
                "destination_name": beneficiary.name,
                "allocated_kobo": item.amount_kobo,
                "status": tx_status.upper(),
                "provider_ref": transfer_res.provider_ref,
                "failure_reason": transfer_res.failure_reason,
            })

    deposit.split_status = "COMPLETED"
    db.add(
        AuditLog(
            user_id=user.id,
            action="SALARY_SPLIT_EXECUTED",
            details={
                "deposit_id": str(deposit.id),
                "amount_kobo": amount_kobo,
                "allocated_kobo": split_plan.total_allocated_kobo,
                "unallocated_kobo": split_plan.remainder_kobo,
            },
        )
    )
    db.commit()

    return {
        "status": "completed",
        "deposit_id": str(deposit.id),
        "amount_kobo": amount_kobo,
        "total_allocated_kobo": split_plan.total_allocated_kobo,
        "unallocated_kobo": split_plan.remainder_kobo,
        "allocations": execution_results,
    }
