import base64
import hashlib
import hmac
import json
import os
import time
from typing import Any, Optional

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import get_settings


bearer_scheme = HTTPBearer(auto_error=False)

INDUSTRY_PRESETS: dict[str, dict[str, Any]] = {
    "IT & Cloud": {
        "key": "IT & Cloud",
        "label": "IT & Cloud Services",
        "po_prefix": "PO-IT",
        "compliance_focus": "SaaS usage caps, Net-30 terms, banned express/emergency surcharges, GSTIN verification.",
        "demo_email": "it@auditops.demo",
        "demo_org": "Meridian Enterprise Systems",
        "starter_po": {
            "vendor_name": "Apex Cloud & Infra Solutions Pvt Ltd",
            "vendor_gstin": "27AABCA1234F1Z5",
            "max_amount": 150000.00,
            "payment_terms": "Net-30 Days",
            "contract_text": (
                "1. Payment terms are strictly Net-30 days from invoice date. "
                "2. Maximum approved Purchase Order budget is INR 1,50,000 including 18% GST (max 2% tolerance). "
                "3. Express shipping, convenience fees, and emergency surcharges are strictly excluded under Clause 4.2 unless pre-approved in writing. "
                "4. All vendor invoices must include a valid 15-character Indian GSTIN."
            ),
        },
    },
    "Manufacturing": {
        "key": "Manufacturing",
        "label": "Manufacturing & Heavy Eng.",
        "po_prefix": "PO-MFG",
        "compliance_focus": "Raw material unit-price variance, demurrage/handling fee bans, HSN/GST accuracy, Net-45 terms.",
        "demo_email": "mfg@auditops.demo",
        "demo_org": "Bharat Steel & Precision Works",
        "starter_po": {
            "vendor_name": "Kalyani Industrial Alloys Pvt Ltd",
            "vendor_gstin": "27AABCK5678M1Z9",
            "max_amount": 350000.00,
            "payment_terms": "Net-45 Days",
            "contract_text": (
                "1. Payment terms are strictly Net-45 days from Goods Receipt Note (GRN). "
                "2. Maximum approved PO budget is INR 3,50,000 including 18% GST (max 2% tolerance). "
                "3. Demurrage charges, emergency air-freight, and unapproved handling surcharges are excluded under Clause 6.1. "
                "4. Valid 15-character Indian GSTIN and matching HSN codes are mandatory."
            ),
        },
    },
    "Healthcare": {
        "key": "Healthcare",
        "label": "Healthcare & Pharma",
        "po_prefix": "PO-HLT",
        "compliance_focus": "Cold-chain surcharge controls, medical batch GST compliance, Net-30 settlement rules.",
        "demo_email": "health@auditops.demo",
        "demo_org": "ApexCare Diagnostics India",
        "starter_po": {
            "vendor_name": "MedLine BioSupply India Pvt Ltd",
            "vendor_gstin": "27AABCM9012H1Z3",
            "max_amount": 220000.00,
            "payment_terms": "Net-30 Days",
            "contract_text": (
                "1. Payment terms are strictly Net-30 days from invoice verification. "
                "2. Maximum approved PO budget is INR 2,20,000 including GST (max 2% tolerance). "
                "3. Unapproved cold-chain rush fees, repackaging charges, and emergency courier surcharges are prohibited under Clause 3.4. "
                "4. All invoices must carry a valid 15-character Indian GSTIN."
            ),
        },
    },
    "Logistics & Freight": {
        "key": "Logistics & Freight",
        "label": "Logistics & Supply Chain",
        "po_prefix": "PO-LOG",
        "compliance_focus": "Fuel surcharge caps, detention/waiting penalties, route SLA compliance, Net-30 terms.",
        "demo_email": None,
        "demo_org": None,
        "starter_po": {
            "vendor_name": "SwiftHaul Freight Corridors Pvt Ltd",
            "vendor_gstin": "27AABCS3456L1Z7",
            "max_amount": 180000.00,
            "payment_terms": "Net-30 Days",
            "contract_text": (
                "1. Payment terms are strictly Net-30 days post Proof of Delivery (POD). "
                "2. Maximum approved PO cap is INR 1,80,000 including GST (max 2% tolerance). "
                "3. Unapproved detention fees, peak fuel surcharges, and express dispatch fees are barred under Clause 5.2. "
                "4. Valid 15-character Indian GSTIN is mandatory."
            ),
        },
    },
    "Retail & E-Commerce": {
        "key": "Retail & E-Commerce",
        "label": "Retail & E-Commerce",
        "po_prefix": "PO-RTL",
        "compliance_focus": "Listing/slotting fee guards, seasonal promo cap enforcement, GSTIN validation, Net-30 terms.",
        "demo_email": None,
        "demo_org": None,
        "starter_po": {
            "vendor_name": "NovaPack Fulfillment Services Pvt Ltd",
            "vendor_gstin": "27AABCN7890R1Z1",
            "max_amount": 125000.00,
            "payment_terms": "Net-30 Days",
            "contract_text": (
                "1. Payment terms are strictly Net-30 days from invoice date. "
                "2. Maximum approved PO cap is INR 1,25,000 including GST (max 2% tolerance). "
                "3. Unapproved slotting fees, packaging surcharges, and rush handling fees are excluded under Clause 2.8. "
                "4. Valid 15-character Indian GSTIN is mandatory."
            ),
        },
    },
}

VALID_INDUSTRIES = list(INDUSTRY_PRESETS.keys())


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + padding)


def hash_password(password: str, salt_hex: Optional[str] = None) -> str:
    salt = bytes.fromhex(salt_hex) if salt_hex else os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return f"pbkdf2_sha256${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, salt_hex, expected_hex = stored_hash.split("$", 2)
        if algo != "pbkdf2_sha256":
            return False
        computed = hash_password(password, salt_hex=salt_hex)
        return hmac.compare_digest(computed, stored_hash)
    except Exception:
        return False


def _jwt_secret() -> bytes:
    settings = get_settings()
    secret = getattr(settings, "auth_secret_key", "") or settings.supabase_key or "auditops-dev-secret-change-me"
    return secret.encode("utf-8")


def create_access_token(org: dict[str, Any], ttl_seconds: int = 60 * 60 * 24 * 7) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": str(org["id"]),
        "email": str(org["email"]),
        "name": str(org["name"]),
        "industry": str(org["industry"]),
        "exp": int(time.time()) + ttl_seconds,
    }
    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    sig = hmac.new(_jwt_secret(), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> dict[str, Any]:
    parts = token.split(".")
    if len(parts) != 3:
        raise HTTPException(status_code=401, detail="Invalid authentication token.")
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(_jwt_secret(), signing_input, hashlib.sha256).digest()
    if not hmac.compare_digest(_b64url_encode(expected_sig), sig_b64):
        raise HTTPException(status_code=401, detail="Invalid token signature.")
    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Malformed authentication token.") from exc

    if int(payload.get("exp", 0)) < int(time.time()):
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    return payload


def get_current_org(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict[str, Any]:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Authentication required. Please sign in.")
    payload = decode_access_token(credentials.credentials)
    return {
        "id": payload["sub"],
        "email": payload["email"],
        "name": payload["name"],
        "industry": payload["industry"],
    }


def sanitize_org(org: dict[str, Any]) -> dict[str, Any]:
    preset = INDUSTRY_PRESETS.get(org.get("industry", ""), {})
    return {
        "id": org["id"],
        "name": org["name"],
        "industry": org["industry"],
        "email": org["email"],
        "default_po_prefix": org.get("default_po_prefix") or preset.get("po_prefix", "PO"),
        "compliance_focus": org.get("compliance_focus") or preset.get("compliance_focus", ""),
        "created_at": org.get("created_at"),
    }
