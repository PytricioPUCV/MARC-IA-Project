import os
import secrets
from datetime import datetime, timedelta, timezone

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from jose import jwt
from pydantic import BaseModel

load_dotenv()

app = FastAPI(title="MARC-IA API")

# CORS — allow frontend origin
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
JWT_SECRET = os.getenv("JWT_SECRET", secrets.token_hex(32))
ALLOWED_DOMAIN = os.getenv("ALLOWED_DOMAIN", "pucv.cl")


# ── Schemas ──────────────────────────────────
class GoogleAuthRequest(BaseModel):
    access_token: str


# ── Routes ───────────────────────────────────
@app.post("/api/auth/google")
async def google_auth(request: GoogleAuthRequest):
    """Receive a Google access_token, verify it, check domain, return JWT."""

    # 1. Call Google userinfo API to validate the token
    async with httpx.AsyncClient() as client:
        response = await client.get(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            headers={"Authorization": f"Bearer {request.access_token}"},
        )

    if response.status_code != 200:
        raise HTTPException(status_code=401, detail="Token de Google inválido")

    user_info = response.json()
    email = user_info.get("email", "")

    # 2. Verify email domain
    if not email.endswith(f"@{ALLOWED_DOMAIN}"):
        raise HTTPException(
            status_code=403,
            detail=f"Solo se permiten cuentas @{ALLOWED_DOMAIN}",
        )

    # 3. Create our own JWT
    token_data = {
        "sub": email,
        "name": user_info.get("name", ""),
        "picture": user_info.get("picture", ""),
        "exp": datetime.now(timezone.utc) + timedelta(hours=24),
    }
    token = jwt.encode(token_data, JWT_SECRET, algorithm="HS256")

    return {
        "token": token,
        "user": {
            "email": email,
            "name": user_info.get("name", ""),
            "picture": user_info.get("picture", ""),
        },
    }


@app.get("/api/health")
async def health():
    return {"status": "ok"}
