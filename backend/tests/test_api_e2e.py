import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import hash_password
from app.db.models import User
from app.db.session import Base, get_db
from app.main import app


@pytest.fixture()
def client_and_db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client, TestingSessionLocal
    app.dependency_overrides.clear()


def test_full_salary_onboarding_split_and_admin_rbac(client_and_db):
    client, SessionLocal = client_and_db

    # 1. Register user
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "first_name": "Samuel",
            "last_name": "Osie",
            "email": "samuel@creativelabs.io",
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == 201
    reg_data = reg.json()
    headers = {"Authorization": f"Bearer {reg_data['access_token']}"}

    # 2. Verify email OTP
    otp_res = client.post(
        "/api/v1/auth/verify-email",
        json={"email": "samuel@creativelabs.io", "otp_code": reg_data["sandbox_otp_hint"]},
    )
    assert otp_res.status_code == 200

    # 3. Submit KYC & provision virtual salary account
    kyc_res = client.post(
        "/api/v1/kyc/submit",
        headers=headers,
        json={
            "id_type": "NIN",
            "id_number": "70123456789",
            "employer_name": "Talent Nation",
            "expected_salary_kobo": 850_000_00,
            "expected_payday": 25,
        },
    )
    assert kyc_res.status_code == 200
    assert kyc_res.json()["kyc_status"] == "approved"

    # 4. Create purpose wallet & split rule (20% to Emergency Buffer)
    w_res = client.post(
        "/api/v1/wallets",
        headers=headers,
        json={"name": "Emergency Buffer", "category": "Emergency", "target_amount_kobo": 1_500_000_00},
    )
    assert w_res.status_code == 201
    wallet_id = w_res.json()["id"]

    r_res = client.post(
        "/api/v1/split-rules",
        headers=headers,
        json={
            "name": "Emergency 20%",
            "destination_type": "WALLET",
            "wallet_id": wallet_id,
            "allocation_method": "PERCENTAGE",
            "percentage_bps": 2000,
            "priority": 1,
        },
    )
    assert r_res.status_code == 201

    # 5. Simulate salary pay-in of ₦850,000.00 (85,000,000 kobo)
    pay_res = client.post(
        "/api/v1/payin/simulate",
        headers=headers,
        json={"amount_kobo": 850_000_00, "reference": "SAL-TEST-999"},
    )
    assert pay_res.status_code == 200

    # Verify wallet got ₦170,000.00 and primary remainder got ₦680,000.00
    wallets = client.get("/api/v1/wallets", headers=headers).json()
    assert wallets[0]["balance_kobo"] == 170_000_00

    me = client.get("/api/v1/me", headers=headers).json()
    assert me["primary_account"]["balance_kobo"] == 680_000_00

    # 6. Regular user is blocked from Admin endpoints (403)
    forbidden = client.get("/api/v1/admin/overview", headers=headers)
    assert forbidden.status_code == 403

    # 7. Seed ADMIN user and verify Admin Overview succeeds (200)
    db = SessionLocal()
    admin = User(
        first_name="Marcus",
        last_name="Vance",
        email="marcus@paysplit.io",
        password_hash=hash_password("AdminPass123!"),
        country="NG",
        role="ADMIN",
        is_email_verified=True,
        kyc_status="approved",
    )
    db.add(admin)
    db.commit()
    db.close()

    admin_login = client.post(
        "/api/v1/auth/login",
        json={"email": "marcus@paysplit.io", "password": "AdminPass123!"},
    )
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
    overview = client.get("/api/v1/admin/overview", headers=admin_headers)
    assert overview.status_code == 200
    assert overview.json()["total_salary_paid_kobo"] == 850_000_00
