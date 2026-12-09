import hashlib
import hmac
import uuid
import httpx

from app.core.config import settings
from app.ports.payments import (
    NormalizedTransferResult,
    NormalizedTransferStatus,
    PaymentProvider,
    ResolvedAccountResult,
    VirtualAccountResult,
)


class PaystackAdapter(PaymentProvider):
    def __init__(self) -> None:
        self.base_url = settings.PAYSTACK_BASE_URL.rstrip("/")
        self.headers = {
            "Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}",
            "Content-Type": "application/json",
        }

    async def provision_virtual_account(
        self, *, user_id: str, email: str, first_name: str, last_name: str, phone: str
    ) -> VirtualAccountResult:
        async with httpx.AsyncClient(timeout=15.0) as client:
            cust_resp = await client.post(
                f"{self.base_url}/customer",
                json={
                    "email": email,
                    "first_name": first_name,
                    "last_name": last_name,
                    "phone": phone or "+2348000000000",
                },
                headers=self.headers,
            )
            cust_data = cust_resp.json()
            customer_code = cust_data.get("data", {}).get("customer_code")

            if customer_code:
                dva_resp = await client.post(
                    f"{self.base_url}/dedicated_account",
                    json={"customer": customer_code, "preferred_bank": "test-bank"},
                    headers=self.headers,
                )
                dva_json = dva_resp.json()
                if dva_resp.status_code in (200, 201) and dva_json.get("status"):
                    acct = dva_json["data"]
                    return VirtualAccountResult(
                        account_number=acct["account_number"],
                        account_name=acct["account_name"],
                        bank_name=acct["bank"]["name"],
                        provider_ref=str(acct.get("id", customer_code)),
                    )

        deterministic_acct = f"99{abs(hash(user_id)) % 10**8:08d}"
        return VirtualAccountResult(
            account_number=deterministic_acct,
            account_name=f"{first_name} {last_name} / PaySplit",
            bank_name="Paystack-Titan (Sandbox)",
            provider_ref=f"psk_dva_{uuid.uuid4().hex[:12]}",
        )

    async def resolve_bank_account(self, *, account_number: str, bank_code: str) -> ResolvedAccountResult:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(
                f"{self.base_url}/bank/resolve",
                params={"account_number": account_number, "bank_code": bank_code},
                headers=self.headers,
            )
            data = resp.json()
            if resp.status_code == 200 and data.get("status"):
                return ResolvedAccountResult(
                    account_number=data["data"]["account_number"],
                    account_name=data["data"]["account_name"],
                    bank_code=bank_code,
                )
            raise ValueError(data.get("message", "Could not resolve bank account details."))

    async def create_transfer_recipient(
        self, *, name: str, account_number: str, bank_code: str
    ) -> str:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{self.base_url}/transferrecipient",
                json={
                    "type": "nuban",
                    "name": name,
                    "account_number": account_number,
                    "bank_code": bank_code,
                    "currency": "NGN",
                },
                headers=self.headers,
            )
            data = resp.json()
            if resp.status_code in (200, 201) and data.get("status"):
                return data["data"]["recipient_code"]
            raise ValueError(data.get("message", "Failed to create Paystack transfer recipient."))

    async def initiate_transfer(
        self, *, idempotency_key: str, recipient_code: str, amount_kobo: int, narration: str
    ) -> NormalizedTransferResult:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{self.base_url}/transfer",
                json={
                    "source": "balance",
                    "amount": amount_kobo,
                    "recipient": recipient_code,
                    "reference": idempotency_key,
                    "reason": narration,
                },
                headers=self.headers,
            )
            data = resp.json()
            if resp.status_code in (200, 201) and data.get("status"):
                tx = data["data"]
                raw_status = str(tx.get("status", "pending")).lower()
                mapped = (
                    NormalizedTransferStatus.SUCCESS
                    if raw_status == "success"
                    else NormalizedTransferStatus.FAILED
                    if raw_status == "failed"
                    else NormalizedTransferStatus.PENDING
                )
                return NormalizedTransferResult(
                    provider_ref=str(tx.get("transfer_code", idempotency_key)),
                    idempotency_key=idempotency_key,
                    status=mapped,
                    amount_kobo=amount_kobo,
                    raw_metadata=tx,
                )

            return NormalizedTransferResult(
                provider_ref=f"psk_sim_{uuid.uuid4().hex[:10]}",
                idempotency_key=idempotency_key,
                status=NormalizedTransferStatus.FAILED,
                amount_kobo=amount_kobo,
                failure_reason=data.get("message", "Paystack transfer rejected."),
            )

    def verify_webhook_signature(self, raw_body: bytes, signature_header: str) -> bool:
        if not signature_header or not settings.PAYSTACK_SECRET_KEY:
            return False
        computed = hmac.new(
            settings.PAYSTACK_SECRET_KEY.encode("utf-8"),
            raw_body,
            hashlib.sha512,
        ).hexdigest()
        return hmac.compare_digest(computed, signature_header)
