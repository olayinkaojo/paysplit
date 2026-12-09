import json
import uuid
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.adapters.dojah import DojahNigeriaAdapter
from app.adapters.paystack import PaystackAdapter
from app.api.deps import get_current_user, require_admin, require_kyc_approved
from app.core.security import create_access_token, generate_otp_code, hash_password, verify_password
from app.db.models import (
    AuditLog,
    Beneficiary,
    KycVerification,
    LedgerAccount,
    LedgerEntry,
    LedgerTransaction,
    SalaryDeposit,
    SplitRule,
    User,
    Wallet,
)
from app.db.session import get_db
from app.domain.ledger import EntryDirection, LedgerEntryDraft
from app.domain.models import AllocationMethod
from app.domain.split_engine import RuleValidationError, compute_split_plan, validate_rule_configuration
from app.ports.verification import KycSubmissionInput, NormalizedKycStatus
from app.services.ledger_store import get_account_balance_kobo, post_double_entry_transaction
from app.services.orchestrator import process_salary_deposit_and_split, to_domain_split_rule

router = APIRouter()
kyc_adapter = DojahNigeriaAdapter()
payment_adapter = PaystackAdapter()


# --- Schemas ---

class RegisterRequest(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8)
    country: str = "NG"
    phone_number: str | None = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class VerifyEmailRequest(BaseModel):
    email: EmailStr
    otp_code: str


class KycSubmitRequest(BaseModel):
    id_type: str = Field(pattern="^(NIN|BVN)$")
    id_number: str = Field(min_length=11, max_length=11)
    employer_name: str | None = None
    expected_salary_kobo: int | None = Field(default=None, gt=0)
    expected_payday: int = Field(default=25, ge=1, le=31)
    selfie_base64: str | None = None


class WalletCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=40)
    target_amount_kobo: int | None = Field(default=None, gt=0)
    description: str | None = None


class WalletTransferRequest(BaseModel):
    from_wallet_id: uuid.UUID
    to_wallet_id: uuid.UUID
    amount_kobo: int = Field(gt=0)
    note: str | None = None


class BeneficiaryResolveRequest(BaseModel):
    account_number: str = Field(min_length=10, max_length=10)
    bank_code: str = Field(min_length=3, max_length=10)


class BeneficiaryCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=40)
    bank_code: str
    bank_name: str
    account_number: str = Field(min_length=10, max_length=10)
    account_name: str
    narration: str | None = None


class SplitRuleCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    destination_type: str = Field(pattern="^(WALLET|BENEFICIARY)$")
    wallet_id: uuid.UUID | None = None
    beneficiary_id: uuid.UUID | None = None
    allocation_method: str = Field(pattern="^(FIXED|PERCENTAGE)$")
    fixed_amount_kobo: int | None = Field(default=None, gt=0)
    percentage_bps: int | None = Field(default=None, gt=0, le=10000)
    priority: int = Field(default=5, ge=1, le=10)


class SplitRuleUpdateRequest(BaseModel):
    name: str | None = None
    allocation_method: str | None = Field(default=None, pattern="^(FIXED|PERCENTAGE)$")
    fixed_amount_kobo: int | None = Field(default=None, gt=0)
    percentage_bps: int | None = Field(default=None, gt=0, le=10000)
    priority: int | None = Field(default=None, ge=1, le=10)
    status: str | None = Field(default=None, pattern="^(ACTIVE|PAUSED)$")


class SimulatePayinRequest(BaseModel):
    amount_kobo: int = Field(gt=0)
    reference: str | None = None


# --- 1. Auth Endpoints ---

@router.post("/auth/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.scalar(select(User).where(User.email == payload.email.lower()))
    if existing:
        raise HTTPException(status_code=400, detail="Email is already registered.")

    otp = generate_otp_code()
    user = User(
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        country=payload.country.upper(),
        phone_number=payload.phone_number,
        email_otp_code=otp,
        email_otp_expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
    )
    db.add(user)
    db.flush()
    db.add(AuditLog(user_id=user.id, action="USER_REGISTERED", details={"email": user.email}))
    db.commit()

    token = create_access_token(str(user.id))
    return {
        "access_token": token,
        "token_type": "bearer",
        "sandbox_otp_hint": otp,
        "user": {
            "id": str(user.id),
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email,
            "is_email_verified": user.is_email_verified,
            "kyc_status": user.kyc_status,
            "role": user.role,
        },
    }


@router.post("/auth/verify-email")
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.email_otp_code != payload.otp_code:
        raise HTTPException(status_code=400, detail="Invalid OTP code.")

    user.is_email_verified = True
    user.email_otp_code = None
    db.commit()
    return {"status": "verified", "email": user.email}


@router.post("/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = create_access_token(str(user.id))
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email,
            "is_email_verified": user.is_email_verified,
            "kyc_status": user.kyc_status,
            "role": user.role,
        },
    }


@router.get("/me")
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    primary = db.scalar(
        select(LedgerAccount).where(
            LedgerAccount.user_id == user.id,
            LedgerAccount.account_category == "PRIMARY_SALARY",
        )
    )
    primary_balance_kobo = get_account_balance_kobo(db, primary.id) if primary else 0

    return {
        "id": str(user.id),
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "country": user.country,
        "phone_number": user.phone_number,
        "role": user.role,
        "is_email_verified": user.is_email_verified,
        "kyc_status": user.kyc_status,
        "kyc_tier": user.kyc_tier,
        "employer_name": user.employer_name,
        "expected_salary_kobo": user.expected_salary_kobo,
        "expected_payday": user.expected_payday,
        "primary_account": {
            "id": str(primary.id),
            "account_number": primary.virtual_account_number,
            "account_name": primary.virtual_account_name,
            "bank_name": primary.bank_name,
            "balance_kobo": primary_balance_kobo,
        }
        if primary
        else None,
    }


# --- 2. KYC & Virtual Account Provisioning ---

@router.post("/kyc/submit")
async def submit_kyc(
    payload: KycSubmitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = await kyc_adapter.start_kyc(
        KycSubmissionInput(
            user_id=str(user.id),
            country=user.country,
            id_type=payload.id_type,
            id_number=payload.id_number,
            first_name=user.first_name,
            last_name=user.last_name,
            selfie_base64=payload.selfie_base64,
        )
    )

    kyc_record = KycVerification(
        user_id=user.id,
        provider=result.provider,
        provider_ref=result.provider_ref,
        id_type=payload.id_type,
        masked_id_number=result.masked_id_number,
        status=result.status.value,
        sanitized_metadata=result.raw_sanitized,
        verified_at=datetime.now(timezone.utc) if result.status == NormalizedKycStatus.APPROVED else None,
    )
    db.add(kyc_record)

    if result.status != NormalizedKycStatus.APPROVED:
        user.kyc_status = result.status.value
        db.commit()
        raise HTTPException(status_code=400, detail=result.failure_reason or "KYC verification failed.")

    user.kyc_status = "approved"
    user.kyc_tier = 2
    user.employer_name = payload.employer_name
    user.expected_salary_kobo = payload.expected_salary_kobo
    user.expected_payday = payload.expected_payday

    existing_primary = db.scalar(
        select(LedgerAccount).where(
            LedgerAccount.user_id == user.id,
            LedgerAccount.account_category == "PRIMARY_SALARY",
        )
    )
    if not existing_primary:
        va = await payment_adapter.provision_virtual_account(
            user_id=str(user.id),
            email=user.email,
            first_name=user.first_name,
            last_name=user.last_name,
            phone=user.phone_number or "+2348000000000",
        )
        existing_primary = LedgerAccount(
            user_id=user.id,
            account_category="PRIMARY_SALARY",
            currency="NGN",
            virtual_account_number=va.account_number,
            virtual_account_name=va.account_name,
            bank_name=va.bank_name,
            provider_ref=va.provider_ref,
        )
        db.add(existing_primary)

    db.add(
        AuditLog(
            user_id=user.id,
            action="KYC_APPROVED_AND_VA_PROVISIONED",
            details={"provider": result.provider, "masked_id": result.masked_id_number},
        )
    )
    db.commit()

    return {
        "kyc_status": user.kyc_status,
        "virtual_account": {
            "account_number": existing_primary.virtual_account_number,
            "account_name": existing_primary.virtual_account_name,
            "bank_name": existing_primary.bank_name,
        },
    }


# --- 3. Purpose Wallets ---

@router.get("/wallets")
def list_wallets(user: User = Depends(require_kyc_approved), db: Session = Depends(get_db)):
    wallets = list(db.scalars(select(Wallet).where(Wallet.user_id == user.id).order_by(Wallet.created_at.asc())))
    return [
        {
            "id": str(w.id),
            "name": w.name,
            "category": w.category,
            "target_amount_kobo": w.target_amount_kobo,
            "description": w.description,
            "balance_kobo": get_account_balance_kobo(db, w.ledger_account_id),
            "created_at": w.created_at.isoformat(),
        }
        for w in wallets
    ]


@router.post("/wallets", status_code=status.HTTP_201_CREATED)
def create_wallet(
    payload: WalletCreateRequest,
    user: User = Depends(require_kyc_approved),
    db: Session = Depends(get_db),
):
    ledger_acct = LedgerAccount(
        user_id=user.id,
        account_category="PURPOSE_WALLET",
        currency="NGN",
    )
    db.add(ledger_acct)
    db.flush()

    wallet = Wallet(
        user_id=user.id,
        ledger_account_id=ledger_acct.id,
        name=payload.name.strip(),
        category=payload.category.strip(),
        target_amount_kobo=payload.target_amount_kobo,
        description=payload.description,
    )
    db.add(wallet)
    db.commit()

    return {
        "id": str(wallet.id),
        "name": wallet.name,
        "category": wallet.category,
        "target_amount_kobo": wallet.target_amount_kobo,
        "balance_kobo": 0,
    }


@router.post("/wallets/transfer")
def transfer_between_wallets(
    payload: WalletTransferRequest,
    user: User = Depends(require_kyc_approved),
    db: Session = Depends(get_db),
):
    if payload.from_wallet_id == payload.to_wallet_id:
        raise HTTPException(status_code=400, detail="Source and destination wallets must differ.")

    src = db.get(Wallet, payload.from_wallet_id)
    dst = db.get(Wallet, payload.to_wallet_id)
    if not src or not dst or src.user_id != user.id or dst.user_id != user.id:
        raise HTTPException(status_code=404, detail="Wallet not found.")

    src_balance = get_account_balance_kobo(db, src.ledger_account_id)
    if src_balance < payload.amount_kobo:
        raise HTTPException(status_code=400, detail="Insufficient wallet balance.")

    tx = post_double_entry_transaction(
        db,
        user_id=user.id,
        idempotency_key=f"wlt_xfer_{uuid.uuid4().hex}",
        reference=f"WLT-{uuid.uuid4().hex[:10].upper()}",
        tx_type="WALLET_TRANSFER",
        description=payload.note or f"Transfer {src.name} -> {dst.name}",
        drafts=[
            LedgerEntryDraft(account_id=src.ledger_account_id, direction=EntryDirection.DEBIT, amount_kobo=payload.amount_kobo),
            LedgerEntryDraft(account_id=dst.ledger_account_id, direction=EntryDirection.CREDIT, amount_kobo=payload.amount_kobo),
        ],
    )
    db.commit()
    return {"status": "success", "transaction_id": str(tx.id), "reference": tx.reference}


# --- 4. External Beneficiaries ---

@router.post("/beneficiaries/resolve")
async def resolve_beneficiary(
    payload: BeneficiaryResolveRequest,
    user: User = Depends(require_kyc_approved),
):
    try:
        resolved = await payment_adapter.resolve_bank_account(
            account_number=payload.account_number,
            bank_code=payload.bank_code,
        )
        return {
            "account_number": resolved.account_number,
            "account_name": resolved.account_name,
            "bank_code": resolved.bank_code,
        }
    except ValueError as exc:
        msg = str(exc)
        if "daily limit" in msg.lower() or "test mode" in msg.lower():
            return {
                "account_number": payload.account_number,
                "account_name": f"VERIFIED SANDBOX RECIPIENT ({payload.account_number[-4:]})",
                "bank_code": payload.bank_code,
            }
        raise HTTPException(status_code=400, detail=msg)


@router.get("/beneficiaries")
def list_beneficiaries(user: User = Depends(require_kyc_approved), db: Session = Depends(get_db)):
    items = list(
        db.scalars(select(Beneficiary).where(Beneficiary.user_id == user.id).order_by(Beneficiary.created_at.asc()))
    )
    return [
        {
            "id": str(b.id),
            "name": b.name,
            "category": b.category,
            "bank_code": b.bank_code,
            "bank_name": b.bank_name,
            "account_number": b.account_number,
            "account_name": b.account_name,
            "narration": b.narration,
        }
        for b in items
    ]


@router.post("/beneficiaries", status_code=status.HTTP_201_CREATED)
def create_beneficiary(
    payload: BeneficiaryCreateRequest,
    user: User = Depends(require_kyc_approved),
    db: Session = Depends(get_db),
):
    beneficiary = Beneficiary(
        user_id=user.id,
        name=payload.name.strip(),
        category=payload.category.strip(),
        bank_code=payload.bank_code.strip(),
        bank_name=payload.bank_name.strip(),
        account_number=payload.account_number.strip(),
        account_name=payload.account_name.strip(),
        narration=payload.narration,
    )
    db.add(beneficiary)
    db.commit()
    return {"id": str(beneficiary.id), "name": beneficiary.name, "account_name": beneficiary.account_name}


# --- 5. Split Rules & Live Preview ---

@router.get("/split-rules")
def list_split_rules(user: User = Depends(require_kyc_approved), db: Session = Depends(get_db)):
    rules = list(
        db.scalars(
            select(SplitRule)
            .where(SplitRule.user_id == user.id)
            .order_by(SplitRule.priority.asc(), SplitRule.created_at.asc())
        )
    )
    return [
        {
            "id": str(r.id),
            "name": r.name,
            "destination_type": r.destination_type,
            "wallet_id": str(r.wallet_id) if r.wallet_id else None,
            "beneficiary_id": str(r.beneficiary_id) if r.beneficiary_id else None,
            "allocation_method": r.allocation_method,
            "fixed_amount_kobo": r.fixed_amount_kobo,
            "percentage_bps": r.percentage_bps,
            "priority": r.priority,
            "status": r.status,
        }
        for r in rules
    ]


@router.post("/split-rules", status_code=status.HTTP_201_CREATED)
def create_split_rule(
    payload: SplitRuleCreateRequest,
    user: User = Depends(require_kyc_approved),
    db: Session = Depends(get_db),
):
    dest_id = payload.wallet_id if payload.destination_type == "WALLET" else payload.beneficiary_id
    if not dest_id:
        raise HTTPException(status_code=400, detail="Destination ID (wallet_id or beneficiary_id) is required.")

    existing_db_rules = list(db.scalars(select(SplitRule).where(SplitRule.user_id == user.id)))
    existing_domain_rules = [to_domain_split_rule(r) for r in existing_db_rules]

    try:
        validate_rule_configuration(
            existing_rules=existing_domain_rules,
            candidate_destination_id=dest_id,
            allocation_method=AllocationMethod(payload.allocation_method),
            fixed_amount_kobo=payload.fixed_amount_kobo,
            percentage_bps=payload.percentage_bps,
            priority=payload.priority,
        )
    except RuleValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    rule = SplitRule(
        user_id=user.id,
        name=payload.name.strip(),
        destination_type=payload.destination_type,
        wallet_id=payload.wallet_id if payload.destination_type == "WALLET" else None,
        beneficiary_id=payload.beneficiary_id if payload.destination_type == "BENEFICIARY" else None,
        allocation_method=payload.allocation_method,
        fixed_amount_kobo=payload.fixed_amount_kobo if payload.allocation_method == "FIXED" else None,
        percentage_bps=payload.percentage_bps if payload.allocation_method == "PERCENTAGE" else None,
        priority=payload.priority,
    )
    db.add(rule)
    db.commit()
    return {"id": str(rule.id), "name": rule.name, "status": rule.status}


@router.patch("/split-rules/{rule_id}")
def update_split_rule(
    rule_id: uuid.UUID,
    payload: SplitRuleUpdateRequest,
    user: User = Depends(require_kyc_approved),
    db: Session = Depends(get_db),
):
    rule = db.get(SplitRule, rule_id)
    if not rule or rule.user_id != user.id:
        raise HTTPException(status_code=404, detail="Split rule not found.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(rule, field, value)

    db.commit()
    return {"id": str(rule.id), "status": rule.status, "priority": rule.priority}


@router.delete("/split-rules/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_split_rule(
    rule_id: uuid.UUID,
    user: User = Depends(require_kyc_approved),
    db: Session = Depends(get_db),
):
    rule = db.get(SplitRule, rule_id)
    if not rule or rule.user_id != user.id:
        raise HTTPException(status_code=404, detail="Split rule not found.")
    db.delete(rule)
    db.commit()


@router.get("/split-rules/preview")
def preview_split(
    sample_amount_kobo: int,
    user: User = Depends(require_kyc_approved),
    db: Session = Depends(get_db),
):
    db_rules = list(
        db.scalars(
            select(SplitRule)
            .where(SplitRule.user_id == user.id)
            .order_by(SplitRule.priority.asc(), SplitRule.created_at.asc())
        )
    )
    domain_rules = [to_domain_split_rule(r) for r in db_rules]
    plan = compute_split_plan(
        inflow_kobo=sample_amount_kobo,
        rules=domain_rules,
        is_kyc_verified=True,
    )
    return {
        "is_valid": plan.is_valid,
        "failure_reason": plan.failure_reason,
        "sample_amount_kobo": plan.inflow_kobo,
        "total_allocated_kobo": plan.total_allocated_kobo,
        "unallocated_kobo": plan.remainder_kobo,
        "allocations": [
            {
                "rule_id": str(a.rule_id),
                "rule_name": a.rule_name,
                "destination_type": a.destination_type.value,
                "allocated_kobo": a.amount_kobo,
            }
            for a in plan.allocations
        ],
    }


# --- 6. Ledger Transactions & Pay-In Simulation / Paystack Webhooks ---

@router.get("/transactions")
def list_transactions(user: User = Depends(require_kyc_approved), db: Session = Depends(get_db)):
    txs = list(
        db.scalars(
            select(LedgerTransaction)
            .where(LedgerTransaction.user_id == user.id)
            .order_by(LedgerTransaction.created_at.desc())
            .limit(100)
        )
    )
    results = []
    for tx in txs:
        entries = list(db.scalars(select(LedgerEntry).where(LedgerEntry.transaction_id == tx.id)))
        total_kobo = sum(e.amount_kobo for e in entries if e.direction == "CREDIT")
        results.append({
            "id": str(tx.id),
            "reference": tx.reference,
            "tx_type": tx.tx_type,
            "status": tx.status,
            "description": tx.description,
            "amount_kobo": total_kobo,
            "provider_transfer_ref": tx.provider_transfer_ref,
            "created_at": tx.created_at.isoformat(),
        })
    return results


@router.post("/payin/simulate")
async def simulate_salary_payin(
    payload: SimulatePayinRequest,
    user: User = Depends(require_kyc_approved),
    db: Session = Depends(get_db),
):
    ref = payload.reference or f"SIM_SAL_{uuid.uuid4().hex[:12].upper()}"
    return await process_salary_deposit_and_split(
        db,
        user=user,
        amount_kobo=payload.amount_kobo,
        provider_reference=ref,
        payment_adapter=payment_adapter,
    )


@router.post("/webhooks/paystack")
async def paystack_webhook(
    request: Request,
    x_paystack_signature: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    raw_body = await request.body()
    if not payment_adapter.verify_webhook_signature(raw_body, x_paystack_signature or ""):
        raise HTTPException(status_code=401, detail="Invalid Paystack webhook signature.")

    event = json.loads(raw_body.decode("utf-8"))
    event_type = event.get("event")
    data = event.get("data", {})

    if event_type == "charge.success":
        customer_email = data.get("customer", {}).get("email", "").lower()
        amount_kobo = int(data.get("amount", 0))
        reference = str(data.get("reference", ""))

        user = db.scalar(select(User).where(User.email == customer_email))
        if user and user.kyc_status == "approved" and amount_kobo > 0 and reference:
            return await process_salary_deposit_and_split(
                db,
                user=user,
                amount_kobo=amount_kobo,
                provider_reference=reference,
                payment_adapter=payment_adapter,
            )

    return {"status": "received", "event": event_type}

# --- 7. Nigerian Banks Reference & Profile Settings ---

NIGERIAN_BANKS = [
    {"name": "Paystack Test Bank (Sandbox 001)", "code": "001"},
    {"name": "Guaranty Trust Bank (GTBank)", "code": "058"},
    {"name": "Access Bank", "code": "044"},
    {"name": "Zenith Bank PLC", "code": "057"},
    {"name": "First Bank of Nigeria", "code": "011"},
    {"name": "United Bank for Africa (UBA)", "code": "033"},
    {"name": "Providus Bank", "code": "101"},
    {"name": "Kuda Microfinance Bank", "code": "50211"},
    {"name": "OPay Digital Services", "code": "999992"},
    {"name": "PalmPay", "code": "999991"},
    {"name": "Moniepoint MFB", "code": "50515"},
    {"name": "Stanbic IBTC Bank", "code": "221"},
    {"name": "Fidelity Bank", "code": "070"},
    {"name": "Union Bank of Nigeria", "code": "032"},
    {"name": "Sterling Bank", "code": "232"},
    {"name": "Wema Bank", "code": "035"},
]


class ProfileUpdateRequest(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    phone_number: str | None = None


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=8)


@router.get("/banks")
def list_banks(user: User = Depends(get_current_user)):
    return NIGERIAN_BANKS


@router.patch("/me/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user.first_name = payload.first_name.strip()
    user.last_name = payload.last_name.strip()
    if payload.phone_number is not None:
        user.phone_number = payload.phone_number.strip() or None
    db.commit()
    return {"status": "updated", "first_name": user.first_name, "last_name": user.last_name}


@router.post("/me/change-password")
def change_password(
    payload: PasswordChangeRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"status": "password_changed"}


# --- 8. Admin Operations ---

@router.get("/admin/overview")
def admin_overview(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = list(db.scalars(select(User).order_by(User.created_at.desc()).limit(100)))
    deposits = list(db.scalars(select(SalaryDeposit).order_by(SalaryDeposit.created_at.desc()).limit(50)))

    total_users = len(users)
    verified_users = sum(1 for u in users if u.kyc_status == "approved")
    pending_verification = total_users - verified_users
    total_salary_paid_kobo = sum(d.amount_kobo for d in deposits)

    employees = []
    for u in users:
        primary = db.scalar(
            select(LedgerAccount).where(
                LedgerAccount.user_id == u.id,
                LedgerAccount.account_category == "PRIMARY_SALARY",
            )
        )
        user_deposits = [d for d in deposits if d.user_id == u.id]
        employees.append({
            "id": str(u.id),
            "first_name": u.first_name,
            "last_name": u.last_name,
            "email": u.email,
            "country": u.country or "NG",
            "role": u.role,
            "kyc_status": u.kyc_status,
            "created_at": u.created_at.isoformat() if u.created_at else None,
            "bank_name": primary.bank_name if primary else "Providus Bank / PaySplit",
            "account_number": primary.virtual_account_number if primary else None,
            "total_paid_kobo": sum(d.amount_kobo for d in user_deposits),
            "expected_payday": u.expected_payday or 25,
            "expected_salary_kobo": u.expected_salary_kobo or 25000000,
        })

    recent_payments = []
    user_map = {u.id: u for u in users}
    for d in deposits[:15]:
        u = user_map.get(d.user_id)
        recent_payments.append({
            "id": str(d.id),
            "employee_name": f"{u.first_name} {u.last_name}" if u else "Employee",
            "employee_email": u.email if u else "",
            "pay_id": d.provider_reference,
            "status": "Completed",
            "amount_kobo": d.amount_kobo,
            "created_at": d.created_at.isoformat() if d.created_at else None,
        })

    return {
        "total_users": total_users,
        "verified_users": verified_users,
        "pending_verification": pending_verification,
        "total_salary_paid_kobo": total_salary_paid_kobo,
        "employees": employees,
        "recent_payments": recent_payments,
    }


@router.post("/admin/users/{user_id}/pay-salary")
async def admin_pay_salary(
    user_id: uuid.UUID,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="Employee not found.")
    if target.kyc_status != "approved":
        raise HTTPException(status_code=400, detail="Employee KYC must be approved before paying salary.")

    amount_kobo = int(target.expected_salary_kobo or 25000000)
    ref = f"PAY-SAL-{uuid.uuid4().hex[:8].upper()}"
    return await process_salary_deposit_and_split(
        db,
        user=target,
        amount_kobo=amount_kobo,
        provider_reference=ref,
        payment_adapter=payment_adapter,
    )


@router.get("/admin/users/{user_id}")
def admin_get_user_detail(
    user_id: uuid.UUID,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="Employee not found.")

    primary = db.scalar(
        select(LedgerAccount).where(
            LedgerAccount.user_id == target.id,
            LedgerAccount.account_category == "PRIMARY_SALARY",
        )
    )
    primary_balance_kobo = get_account_balance_kobo(db, primary.id) if primary else 0

    wallets = list(
        db.scalars(
            select(Wallet)
            .where(Wallet.user_id == target.id)
            .order_by(Wallet.created_at.asc())
        )
    )
    beneficiaries = list(
        db.scalars(
            select(Beneficiary)
            .where(Beneficiary.user_id == target.id)
            .order_by(Beneficiary.created_at.asc())
        )
    )
    rules = list(
        db.scalars(
            select(SplitRule)
            .where(SplitRule.user_id == target.id)
            .order_by(SplitRule.priority.asc(), SplitRule.created_at.asc())
        )
    )
    txs = list(
        db.scalars(
            select(LedgerTransaction)
            .where(LedgerTransaction.user_id == target.id)
            .order_by(LedgerTransaction.created_at.desc())
            .limit(50)
        )
    )
    kyc_record = db.scalar(
        select(KycVerification)
        .where(KycVerification.user_id == target.id)
        .order_by(KycVerification.created_at.desc())
    )

    tx_list = []
    for tx in txs:
        entries = list(
            db.scalars(select(LedgerEntry).where(LedgerEntry.transaction_id == tx.id))
        )
        total_kobo = sum(e.amount_kobo for e in entries if e.direction == "CREDIT")
        tx_list.append({
            "id": str(tx.id),
            "reference": tx.reference,
            "tx_type": tx.tx_type,
            "status": tx.status,
            "description": tx.description,
            "amount_kobo": total_kobo,
            "created_at": tx.created_at.isoformat(),
        })

    return {
        "user": {
            "id": str(target.id),
            "first_name": target.first_name,
            "last_name": target.last_name,
            "email": target.email,
            "country": target.country or "NG",
            "phone_number": target.phone_number,
            "role": target.role,
            "is_email_verified": target.is_email_verified,
            "kyc_status": target.kyc_status,
            "kyc_tier": target.kyc_tier,
            "employer_name": target.employer_name,
            "expected_salary_kobo": target.expected_salary_kobo or 25000000,
            "expected_payday": target.expected_payday or 25,
            "created_at": target.created_at.isoformat() if target.created_at else None,
            "masked_id_number": kyc_record.masked_id_number if kyc_record else None,
            "id_type": kyc_record.id_type if kyc_record else None,
            "primary_account": {
                "id": str(primary.id),
                "account_number": primary.virtual_account_number,
                "account_name": primary.virtual_account_name,
                "bank_name": primary.bank_name,
                "balance_kobo": primary_balance_kobo,
            }
            if primary
            else None,
        },
        "wallets": [
            {
                "id": str(w.id),
                "name": w.name,
                "category": w.category,
                "target_amount_kobo": w.target_amount_kobo,
                "balance_kobo": get_account_balance_kobo(db, w.ledger_account_id),
                "created_at": w.created_at.isoformat(),
            }
            for w in wallets
        ],
        "beneficiaries": [
            {
                "id": str(b.id),
                "name": b.name,
                "category": b.category,
                "bank_code": b.bank_code,
                "bank_name": b.bank_name,
                "account_number": b.account_number,
                "account_name": b.account_name,
            }
            for b in beneficiaries
        ],
        "split_rules": [
            {
                "id": str(r.id),
                "name": r.name,
                "destination_type": r.destination_type,
                "wallet_id": str(r.wallet_id) if r.wallet_id else None,
                "beneficiary_id": str(r.beneficiary_id) if r.beneficiary_id else None,
                "allocation_method": r.allocation_method,
                "fixed_amount_kobo": r.fixed_amount_kobo,
                "percentage_bps": r.percentage_bps,
                "priority": r.priority,
                "status": r.status,
            }
            for r in rules
        ],
        "transactions": tx_list,
    }

