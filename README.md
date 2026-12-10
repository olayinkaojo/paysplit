# PaySplit — Automated Salary Partitioning & Disbursement Platform

**Live Web Application:** https://paysplit-gcj0z0n1b-olayinka-ojos-projects.vercel.app  
**Tool & Architecture Writeup:** [TOOL_CHOICE_WRITEUP.md](./TOOL_CHOICE_WRITEUP.md)

PaySplit is an end-to-end fintech application that automatically routes a user's incoming salary into multiple destinations—savings vaults and external bank beneficiaries—based on user-defined rules executed every pay cycle.

---

## 1. System Architecture

PaySplit separates domain financial logic from external vendor SDKs using a **Ports & Adapters** architecture:

    Next.js 16 Web App (Vercel)
      ├── Landing & Auth/OTP Flow
      ├── 3-Step KYC & Biometric Liveness Onboarding
      ├── Dashboard, Purpose Wallets, Beneficiaries & Split Rules
      ├── Transaction Ledger, Receipts & CSV Export
      └── Admin Oversight & Reconciliation Portal
             │
             ▼  HTTPS / JWT Bearer
    FastAPI Backend (Render)
      ├── Core Domain & Services (Vendor-Agnostic)
      │     ├── Deterministic Split Engine (Priority Fixed + Percentage Composition)
      │     ├── Double-Entry Ledger (Integer Kobo Accounting, Debits == Credits)
      │     └── Idempotent Pay-Cycle Orchestrator & Scheduler
      └── Provider Ports & Adapters
            ├── VerificationProvider ──▶ DojahNigeriaAdapter (NIN, BVN, Liveness)
            └── PaymentProvider      ──▶ PaystackAdapter (Virtual Accounts, Transfers, Webhooks)

### Key Financial & Security Invariants
- **Integer Minor-Unit Money (`kobo`):** Every monetary value is stored and processed as an integer (`₦1.00 = 100 kobo`), preventing floating-point rounding discrepancies.
- **Immutable Double-Entry Ledger:** Every salary pay-in, vault transfer, and beneficiary payout records balanced debit and credit postings (`SUM(debits) == SUM(credits)`).
- **Deterministic Split Execution:** Rules run in ascending `priority` order; over-allocation above 100% is blocked, and unallocated funds remain in the primary spend balance.
- **Idempotency & Safe Retries:** Duplicate webhook deliveries or repeated triggers are deduplicated by unique transaction/cycle references so beneficiaries are never paid twice.
- **KYC-Gated Disbursements:** Users must complete identity verification and liveness checks before virtual collection account issuance or fund disbursement is enabled.

---

## 2. Repository Structure

    paysplit/
    ├── backend/                  # FastAPI API, split engine, double-entry ledger, provider adapters
    │   ├── app/
    │   │   ├── adapters/         # DojahNigeriaAdapter & PaystackAdapter
    │   │   ├── api/v1/           # Versioned REST endpoints, RBAC, and admin routes
    │   │   ├── core/             # Config, JWT security, rate limiting
    │   │   ├── db/               # SQLAlchemy models & database session
    │   │   ├── domain/           # Pure split calculation engine
    │   │   ├── ports/            # VerificationProvider & PaymentProvider interfaces
    │   │   └── services/         # Ledger & split execution orchestrator
    │   └── tests/                # Pytest unit & integration test suite
    ├── frontend/                 # Next.js 16 App Router frontend
    │   ├── public/               # Brand assets & hero MacBook render
    │   └── src/
    │       ├── app/              # Pages: /, /kyc, /dashboard, /settings, /admin
    │       ├── components/       # AuthModals, PaysplitLogo, AppShell
    │       └── lib/              # Typed API client & kobo/Naira formatting utilities
    ├── README.md
    └── TOOL_CHOICE_WRITEUP.md

---

## 3. Local Setup & Running Instructions

### Backend (FastAPI)

    cd backend
    python -m venv .venv
    source .venv/bin/activate
    pip install -r requirements.txt

Create `backend/.env`:

    SECRET_KEY=replace-with-a-strong-random-secret
    DATABASE_URL=sqlite:///./paysplit.db
    DOJAH_APP_ID=your-dojah-sandbox-app-id
    DOJAH_SECRET_KEY=your-dojah-sandbox-secret-key
    DOJAH_BASE_URL=https://sandbox.dojah.io
    PAYSTACK_SECRET_KEY=sk_test_your-paystack-secret-key
    CORS_ORIGINS=http://localhost:3000

Run the API server (OpenAPI docs available at `http://localhost:8000/docs`):

    uvicorn app.main:app --reload --port 8000

### Frontend (Next.js)

    cd frontend
    npm install

Create `frontend/.env.local`:

    NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1

Run the web app at `http://localhost:3000`:

    npm run dev

---

## 4. Running Automated Tests

    cd backend
    pytest -v
