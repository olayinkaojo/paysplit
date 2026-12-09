from datetime import datetime, timedelta, timezone
import secrets
import bcrypt
from jose import JWTError, jwt

from app.core.config import settings

ALGORITHM = "HS256"
SECRET = getattr(settings, "JWT_SECRET_KEY", None) or getattr(settings, "SECRET_KEY", "dev-secret-change-me")


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))


def create_access_token(subject: str, expires_minutes: int = 60 * 24) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=expires_minutes)
    payload = {"sub": subject, "exp": expire}
    return jwt.encode(payload, SECRET, algorithm=ALGORITHM)


def decode_access_token(token: str) -> str | None:
    try:
        payload = jwt.decode(token, SECRET, algorithms=[ALGORITHM])
        return payload.get("sub")
    except JWTError:
        return None


def generate_otp_code() -> str:
    return f"{secrets.randbelow(900000) + 100000}"
