from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.routes import router as v1_router
from app.core.config import settings
from app.db.session import Base, engine
import app.db.models  # noqa: F401

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="PaySplit API",
    version="1.0.0",
    description="Automated salary routing, double-entry ledger, and multi-adapter fintech backend.",
)

extra_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
allowed_origins = list(
    {
        settings.FRONTEND_URL.rstrip("/"),
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        *[o.rstrip("/") for o in extra_origins],
    }
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "paysplit-backend"}


app.include_router(v1_router, prefix="/api/v1")
