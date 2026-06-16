import hmac
import hashlib
import httpx
import os
import logging

logger = logging.getLogger("uvicorn.error")

FLOW_API_KEY = os.getenv("FLOW_API_KEY", "")
FLOW_SECRET_KEY = os.getenv("FLOW_SECRET_KEY", "")
FLOW_URL = os.getenv("FLOW_URL", "https://sandbox.flow.cl/api")

def _sign_params(params: dict) -> str:
    """
    Firma los parámetros para la API de Flow usando HMAC SHA256.
    Se ordenan alfabéticamente por llave y se concatenan llave+valor.
    """
    sorted_keys = sorted(params.keys())
    text = "".join(f"{k}{params[k]}" for k in sorted_keys)
    signature = hmac.new(
        FLOW_SECRET_KEY.encode('utf-8'),
        text.encode('utf-8'),
        hashlib.sha256
    ).hexdigest()
    return signature

async def create_payment(order_id: str, subject: str, amount: int, email: str, url_return: str, url_confirmation: str) -> dict:
    """
    Crea una solicitud de pago en Flow.
    Devuelve un diccionario con la 'url' y 'token' de Flow.
    """
    if not FLOW_API_KEY or not FLOW_SECRET_KEY:
        raise ValueError("Credenciales de Flow no configuradas.")

    params = {
        "apiKey": FLOW_API_KEY,
        "commerceOrder": order_id,
        "subject": subject,
        "currency": "CLP",
        "amount": amount,
        "email": email,
        "paymentMethod": 9,  # 9 = Todos los medios de pago
        "urlConfirmation": url_confirmation,
        "urlReturn": url_return,
    }
    params["s"] = _sign_params(params)

    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(f"{FLOW_URL}/payment/create", data=params)
            response.raise_for_status()
            return response.json()
        except httpx.HTTPStatusError as e:
            logger.error("Error Flow API: %s", e.response.text)
            raise

async def get_payment_status(token: str) -> dict:
    """
    Obtiene el estado actual de un pago en Flow a partir de su token.
    """
    if not FLOW_API_KEY or not FLOW_SECRET_KEY:
        raise ValueError("Credenciales de Flow no configuradas.")

    params = {
        "apiKey": FLOW_API_KEY,
        "token": token,
    }
    params["s"] = _sign_params(params)

    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(f"{FLOW_URL}/payment/getStatus", params=params)
            response.raise_for_status()
            return response.json()
        except httpx.HTTPStatusError as e:
            logger.error("Error Flow API getStatus: %s", e.response.text)
            raise
