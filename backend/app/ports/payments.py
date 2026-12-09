from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import Enum
from typing import Any


class NormalizedTransferStatus(str, Enum):
    PENDING = "pending"
    SUCCESS = "success"
    FAILED = "failed"
    RETRYING = "retrying"


@dataclass(frozen=True)
class VirtualAccountResult:
    account_number: str
    account_name: str
    bank_name: str
    provider_ref: str


@dataclass(frozen=True)
class ResolvedAccountResult:
    account_number: str
    account_name: str
    bank_code: str


@dataclass(frozen=True)
class NormalizedTransferResult:
    provider_ref: str
    idempotency_key: str
    status: NormalizedTransferStatus
    amount_kobo: int
    failure_reason: str | None = None
    raw_metadata: dict[str, Any] | None = None


class PaymentProvider(ABC):
    @abstractmethod
    async def provision_virtual_account(
        self, *, user_id: str, email: str, first_name: str, last_name: str, phone: str
    ) -> VirtualAccountResult: ...

    @abstractmethod
    async def resolve_bank_account(self, *, account_number: str, bank_code: str) -> ResolvedAccountResult: ...

    @abstractmethod
    async def create_transfer_recipient(
        self, *, name: str, account_number: str, bank_code: str
    ) -> str: ...

    @abstractmethod
    async def initiate_transfer(
        self, *, idempotency_key: str, recipient_code: str, amount_kobo: int, narration: str
    ) -> NormalizedTransferResult: ...

    @abstractmethod
    def verify_webhook_signature(self, raw_body: bytes, signature_header: str) -> bool: ...
