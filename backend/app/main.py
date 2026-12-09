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

frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:3000")

app.add_middleware(
    CORSMiddleware,
    allow_origins=list({frontend_url, "http://localhost:3000", "http://127.0.0.1:3000"}),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "paysplit-backend"}


app.include_router(v1_router, prefix="/api/v1")
