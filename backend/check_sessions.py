"""
Verificación manual del flujo de sesiones de chat (NO es un test de pytest).

Requiere PostgreSQL levantado y un backend/.env real. Ejecutar desde backend/:
    python check_sessions.py

Los tests automáticos, sin servicios externos, están en backend/tests/.
"""

import asyncio
import os
import uuid
from datetime import datetime, timedelta, timezone
from jose import jwt
import httpx

# Cargar .env
from dotenv import find_dotenv, load_dotenv
env_mode = os.getenv("ENV_MODE")
if env_mode:
    path = find_dotenv(f".env.{env_mode}")
    if path:
        load_dotenv(path)
path_local = find_dotenv(".env.local")
if path_local:
    load_dotenv(path_local)
path_default = find_dotenv(".env")
if path_default:
    load_dotenv(path_default)

from main import app, JWT_SECRET
from database import get_db, async_session, init_db
from models import User

# Obtener o crear un usuario de prueba
async def get_test_user():
    async with async_session() as session:
        from sqlalchemy import select
        result = await session.execute(select(User).where(User.email == "test@pucv.cl"))
        user = result.scalar_one_or_none()
        if not user:
            user = User(email="test@pucv.cl", full_name="Test User", role="ESTUDIANTE")
            session.add(user)
            await session.commit()
            await session.refresh(user)
        return user

def create_token(user):
    token_data = {
        "sub": user.email,
        "user_id": str(user.id),
        "role": user.role,
        "name": user.full_name,
        "exp": datetime.now(timezone.utc) + timedelta(hours=24),
    }
    return jwt.encode(token_data, JWT_SECRET, algorithm="HS256")

async def run_test():
    print("Inicializando DB...")
    await init_db()
    
    print("Iniciando pruebas de sesión...")
    user = await get_test_user()
    token = create_token(user)
    headers = {"Authorization": f"Bearer {token}"}
    
    # httpx.AsyncClient natively supports ASGI apps via `transport=httpx.ASGITransport(app=app)`
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Limpiar sesiones anteriores si hay (opcional)
        print("Listando sesiones iniciales...")
        res = await client.get("/api/sessions", headers=headers)
        assert res.status_code == 200, f"Error listando: {res.text}"
        inicial = res.json()
        print(f"Sesiones iniciales: {len(inicial)}")
        
        # 2. Crear sesión mediante chat
        print("Enviando mensaje para crear nueva sesión...")
        res = await client.post("/api/chat", json={"consulta": "¿Qué es la PUCV?"}, headers=headers)
        assert res.status_code == 200, f"Error chat: {res.text}"
        data = res.json()
        session_id = data.get("session_id")
        assert session_id is not None, "El backend no devolvió session_id"
        print(f"Sesión creada automáticamente con ID: {session_id}")
        
        # 3. Listar sesiones, ahora debe haber +1
        res = await client.get("/api/sessions", headers=headers)
        sesiones = res.json()
        assert any(s["id"] == session_id for s in sesiones), "La sesión nueva no aparece en la lista"
        print("La sesión aparece correctamente en GET /api/sessions")
        
        # 4. Enviar un segundo mensaje con el mismo session_id
        print("Enviando un segundo mensaje a la misma sesión...")
        res2 = await client.post("/api/chat", json={"consulta": "Interesante", "session_id": session_id}, headers=headers)
        assert res2.status_code == 200, f"Error chat 2: {res2.text}"
        assert res2.json()["session_id"] == session_id, "El session_id devuelto cambió"
        
        # 5. Listar los mensajes de la sesión
        print("Recuperando mensajes de la sesión...")
        res3 = await client.get(f"/api/sessions/{session_id}/messages", headers=headers)
        assert res3.status_code == 200, f"Error listando mensajes: {res3.text}"
        mensajes = res3.json()
        assert len(mensajes) == 4, f"Se esperaban 4 mensajes (User-Bot, User-Bot), se obtuvieron {len(mensajes)}"
        print("Los mensajes de la sesión se recuperaron correctamente")
        
        # 6. Crear una sesión manual
        print("Creando sesión vacía...")
        res4 = await client.post("/api/sessions", headers=headers)
        assert res4.status_code == 200, f"Error creando sesión: {res4.text}"
        manual_session_id = res4.json()["id"]
        
        # 7. Eliminar sesión manual
        print("Eliminando sesión manual...")
        res5 = await client.delete(f"/api/sessions/{manual_session_id}", headers=headers)
        assert res5.status_code == 200, f"Error eliminando sesión: {res5.text}"
        
        print("[OK] Todas las pruebas backend de sesiones fueron exitosas.")

if __name__ == "__main__":
    asyncio.run(run_test())
