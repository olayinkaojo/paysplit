from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_ENV: str = "development"
    DATABASE_URL: str
    JWT_SECRET_KEY: str = "change-this-to-a-long-random-secret-key-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    FRONTEND_URL: str = "http://localhost:3000"
    CORS_ORIGINS: str = ""

    PAYSTACK_SECRET_KEY: str = ""
    PAYSTACK_PUBLIC_KEY: str = ""
    PAYSTACK_BASE_URL: str = "https://api.paystack.co"

    DOJAH_APP_ID: str = ""
    DOJAH_PRIVATE_KEY: str = ""
    DOJAH_BASE_URL: str = "https://sandbox.dojah.io"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
