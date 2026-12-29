import uuid
from fastapi import APIRouter, Depends, HTTPException

from app.schemas import LoginRequest, RegisterRequest
from app.services import auth_service, supabase_client


router = APIRouter(prefix="/api/auth", tags=["Authentication & Workspaces"])


@router.get("/industries")
def list_industries():
    return [
        {
            "key": meta["key"],
            "label": meta["label"],
            "po_prefix": meta["po_prefix"],
            "compliance_focus": meta["compliance_focus"],
            "demo_email": meta["demo_email"],
            "demo_org": meta["demo_org"],
        }
        for meta in auth_service.INDUSTRY_PRESETS.values()
    ]


@router.post("/register")
def register_organization(payload: RegisterRequest):
    if payload.industry not in auth_service.INDUSTRY_PRESETS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid industry. Choose one of: {', '.join(auth_service.VALID_INDUSTRIES)}",
        )

    existing = supabase_client.get_org_by_email(payload.email.lower())
    if existing:
        raise HTTPException(status_code=409, detail="An organization with this email already exists.")

    preset = auth_service.INDUSTRY_PRESETS[payload.industry]
    org = supabase_client.create_organization(
        {
            "name": payload.name,
            "industry": payload.industry,
            "email": payload.email.lower(),
            "password_hash": auth_service.hash_password(payload.password),
            "default_po_prefix": preset["po_prefix"],
            "compliance_focus": preset["compliance_focus"],
        }
    )

    # Seed one starter PO tailored to the chosen industry
    starter = preset["starter_po"]
    po_number = f"{preset['po_prefix']}-2026-{uuid.uuid4().hex[:4].upper()}"
    supabase_client.create_po(
        {
            "org_id": org["id"],
            "po_number": po_number,
            "vendor_name": starter["vendor_name"],
            "vendor_gstin": starter["vendor_gstin"],
            "max_amount": starter["max_amount"],
            "payment_terms": starter["payment_terms"],
            "contract_text": starter["contract_text"],
            "file_url": None,
        }
    )

    token = auth_service.create_access_token(org)
    return {
        "token": token,
        "organization": auth_service.sanitize_org(org),
    }


@router.post("/login")
def login_organization(payload: LoginRequest):
    org = supabase_client.get_org_by_email(payload.email.lower())
    if not org or not auth_service.verify_password(payload.password, org.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid work email or password.")

    token = auth_service.create_access_token(org)
    return {
        "token": token,
        "organization": auth_service.sanitize_org(org),
    }


@router.get("/me")
def get_me(current_org: dict = Depends(auth_service.get_current_org)):
    org = supabase_client.get_org_by_id(current_org["id"])
    if not org:
        raise HTTPException(status_code=404, detail="Organization workspace not found.")
    return auth_service.sanitize_org(org)
