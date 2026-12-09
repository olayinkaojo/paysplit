from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import Enum
from typing import Any


class NormalizedKycStatus(str, Enum):
    UNVERIFIED = "unverified"
    PENDING = "pending"
    IN_REVIEW = "in_review"
    APPROVED = "approved"
    REJECTED = "rejected"


@dataclass(frozen=True)
class KycSubmissionInput:
    user_id: str
    country: str
    id_type: str
    id_number: str
    first_name: str
    last_name: str
    selfie_base64: str | None = None


@dataclass(frozen=True)
class NormalizedKycResult:
    provider: str
    provider_ref: str
    status: NormalizedKycStatus
    masked_id_number: str
    failure_reason: str | None = None
    raw_sanitized: dict[str, Any] | None = None


class VerificationProvider(ABC):
    @abstractmethod
    async def start_kyc(self, payload: KycSubmissionInput) -> NormalizedKycResult: ...

    @abstractmethod
    async def get_status(self, provider_ref: str) -> NormalizedKycResult: ...

    @abstractmethod
    def handle_webhook(self, payload: dict[str, Any], signature: str | None) -> NormalizedKycResult: ...
