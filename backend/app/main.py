from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from postgrest.exceptions import APIError as PostgrestAPIError

from app.config import get_settings
from app.routers import analytics, auth, invoices


settings = get_settings()

app = FastAPI(
    title="AuditOps API",
    description="Enterprise Multi-Industry AI Invoice & Contract Compliance Auditor",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(PostgrestAPIError)
def handle_postgrest_error(_request: Request, exc: PostgrestAPIError):
    return JSONResponse(
        status_code=502,
        content={"detail": f"Supabase query error: {exc.message or str(exc)}"},
    )

app.include_router(auth.router)
app.include_router(invoices.router)
app.include_router(analytics.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    cfg = get_settings()
    return {
        "status": "ok",
        "service": "auditops-backend",
        "gemini_model": cfg.gemini_model,
        "gemini_configured": cfg.gemini_configured,
        "supabase_configured": cfg.supabase_configured,
    }
