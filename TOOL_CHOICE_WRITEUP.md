# PaySplit — Tool, Sandbox & Architecture Choice Writeup

**Project Overview & Setup:** [README.md](./README.md)  
**Live Deployment:** https://paysplit-gcj0z0n1b-olayinka-ojos-projects.vercel.app

This document explains the tools, third-party sandboxes, platforms, languages, and frameworks selected to build PaySplit end to end on free tiers, along with the engineering trade-offs behind each choice.

---

## 1. Language & Backend Framework: Python 3 + FastAPI
- **Why chosen:** FastAPI provides native `async/await` concurrency for external KYC and payment HTTP calls, automatic request/response schema validation via Pydantic v2, clean dependency injection for authentication and RBAC (`get_current_user`, `require_kyc_approved`, `require_admin`), and automatic OpenAPI documentation (`/docs`).
- **Trade-off:** Python's explicit integer arithmetic and Pydantic type enforcement reduce subtle serialization bugs around monetary amounts compared to dynamically typed JavaScript backends, allowing rapid, verifiable delivery within the 5–7 day assessment timebox.

## 2. Frontend Framework: Next.js 16 (App Router) + TypeScript + Tailwind CSS
- **Why chosen:** Next.js App Router with TypeScript enabled modular, type-safe construction of the multi-step onboarding flow, interactive split-rule allocation progress visualizer, filterable transaction ledger, downloadable CSV statements, and admin oversight portal while maintaining 1:1 visual parity with the Figma design system.
- **Trade-off:** All provider secret keys remain strictly on the backend; the frontend communicates exclusively over authenticated Bearer JWT calls to `/api/v1`.

## 3. Database & Persistence: PostgreSQL (Production) / SQLite (Local) via SQLAlchemy 2.0
- **Why chosen:** Financial ledgers require ACID transactional guarantees. Using SQLAlchemy 2.0 with relational tables ensures that paired debit and credit journal entries for every salary split commit atomically or roll back completely on error, while storing all amounts in integer minor units (`kobo`).
- **Trade-off:** SQLite enables zero-friction local development and fast automated test runs, while PostgreSQL provides durable concurrent persistence in production.

## 4. KYC Verification Sandbox: Dojah (Nigeria Regional Adapter)
- **Why chosen:** Dojah provides a free developer sandbox tailored specifically to Nigerian identity rails (`NIN`, `BVN`, and selfie/liveness checks).
- **Architectural Isolation:** Dojah is encapsulated inside `DojahNigeriaAdapter` behind a vendor-agnostic `VerificationProvider` port (`start_kyc()`, `get_status()`, `handle_webhook()`). Adding an international provider (e.g., Stripe Identity or Persona) requires only adding a new adapter without modifying the split engine or ledger.

## 5. Payments & Collection Sandbox: Paystack (Test Mode)
- **Why chosen:** Paystack's free test sandbox supports Nigerian bank account resolution, dedicated virtual collection accounts, transfer recipient registration, outbound transfers, and signed webhooks.
- **Architectural Isolation:** Paystack is encapsulated inside `PaystackAdapter` behind a vendor-agnostic `PaymentProvider` port (`pay_in()`, `transfer()`, `handle_webhook()`), enforcing idempotency keys on every reference so retries never double-disburse funds.

## 6. Hosting & Deployment: Vercel + Render (Free Tiers)
- **Why chosen:** Vercel (Next.js frontend) and Render (FastAPI backend) provide free-tier hosting with automatic GitHub CI/CD deployments, managed TLS/HTTPS certificates, and isolated environment secrets—meeting the strict zero-paid-subscription requirement while keeping the live product continuously accessible.
