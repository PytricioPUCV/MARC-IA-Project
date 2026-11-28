<div align="center">

# 🧠 MARC-IA

**Asistente de Orientación Institucional — PUCV**

[![CI](https://github.com/PytricioPUCV/MARC-IA-Project/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/PytricioPUCV/MARC-IA-Project/actions/workflows/ci.yml)
[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://docs.docker.com/compose/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-4.2-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

*Asistente virtual inteligente que utiliza tecnología RAG para brindar orientación institucional precisa a estudiantes de la Pontificia Universidad Católica de Valparaíso.*

<img src="docs/marc-ia-portada.gif" alt="Recorrido por la portada de MARC-IA: titular, temas, cómo funciona y movilidad reducida" width="100%">

---

**Grupo 5 · Taller de Ingeniería de Software**

</div>

---

## 📋 Tabla de Contenidos

- [Demo](#-demo)
- [Capturas](#-capturas)
- [Descripción](#-descripción)
- [Arquitectura](#-arquitectura)
- [Stack Tecnológico](#-stack-tecnológico)
- [Requisitos Previos](#-requisitos-previos)
- [Instalación y Configuración](#-instalación-y-configuración)
- [Ejecución Local](#-ejecución-local)
- [Estructura del Proyecto](#-estructura-del-proyecto)
- [Esquema de Base de Datos](#-esquema-de-base-de-datos)
- [API Endpoints](#-api-endpoints)
- [Flujo de Autenticación](#-flujo-de-autenticación)
- [Flujo de Sugerencias](#-flujo-de-sugerencias)
- [Comandos Docker Útiles](#-comandos-docker-útiles)
- [Tests y CI](#-tests-y-ci)
- [Equipo](#-equipo)

---

## 🎬 Demo

Dos preguntas en el chat: la fecha de la Expo Software y dónde queda el edificio IBC, con la foto del edificio y las fuentes de la respuesta.

![Demostración del chat de MARC-IA: dos preguntas, sus respuestas y las fuentes](docs/marc-ia-demo.gif)

---

## 📸 Capturas

### Inicio

![Portada de MARC-IA con el titular y un ejemplo de conversación sobre una sala del edificio IBC](docs/capturas/inicio.png)

### Chat

![Chat con el aviso de movilidad reducida, la placa del edificio IBC y las fuentes de la respuesta](docs/capturas/chat.png)

*Capturas de la aplicación con datos de ejemplo.*

---

## 📖 Descripción

MARC-IA es un asistente virtual institucional desarrollado para la PUCV que permite a los estudiantes consultar información sobre trámites, fechas académicas, servicios universitarios y más, utilizando tecnología **RAG (Retrieval-Augmented Generation)** para entregar respuestas precisas basadas en información oficial.

### Características Principales

- 🔐 **Autenticación Institucional** — Login exclusivo con cuentas `@mail.pucv.cl` vía Google OAuth 2.0
- 💾 **Historial y Persistencia** — Guardado automático de usuarios, sesiones de chat y mensajes en PostgreSQL
- 💬 **RAG Avanzado** — Respuestas precisas sobre documentos con visualización de fuentes referenciadas
- 📍 **Reconocimiento de Edificios** — Detección automática de dependencias (ej. IBC) e inyección visual de fachadas
- ♿ **Accesibilidad Integral** — Preferencia de movilidad reducida (Rutas accesibles priorizadas) y feedback visual (♿)
- 📊 **Feedback y Analíticas** — Sistema de calificación de respuestas (👍/👎) y registro detallado para métricas de uso
- 🛡️ **Control de Acceso (RBAC)** — Sistema de roles (`ESTUDIANTE` / Admin) para vistas administrativas
- 🎨 **Identidad visual** — Azul marino y dorado de la PUCV, tema claro por defecto y oscuro opcional, con contraste WCAG AA
- 📱 **Mobile-First** — Diseño responsivo optimizado para dispositivos móviles

---

## 🏗 Arquitectura

```text
┌────────────────────────────────────────────────────────────┐
│                         CLIENTE                           │
│ React 19 + Vite · Tailwind CSS 4 · React Router 7         │
│ Google OAuth Provider · AuthContext (JWT en localStorage) │
│ Rutas: / (Landing) · /chat (Dashboard protegido)          │
└──────────────────┬─────────────────────────────────────────┘
                   │ HTTP (CORS)
                   ▼
┌────────────────────────────────────────────────────────────┐
│                       BACKEND API                         │
│ FastAPI · Uvicorn (async) · SQLAlchemy 2.x (asyncpg)      │
│ POST /api/auth/google → Validación + Upsert + JWT         │
│ POST /api/chat        → RAG (ChromaDB + DeepSeek)         │
│ GET  /api/health      → Health check                      │
└──────────────────┬─────────────────────────┬───────────────┘
                   │ postgresql+asyncpg      │ Vector/LLM
                   ▼                         ▼
┌────────────────────────────────────────────────────────────┐
│                     BASE DE DATOS                         │
│ PostgreSQL 16 (Alpine) · Docker Container                 │
│ Volumen persistente: marcia_pgdata                        │
│ Tabla: users (id, email, full_name, avatar_url, role,     │
│         created_at)                                       │
└────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────┐
│                    MOTOR RAG (Local)                      │
│ ChromaDB (Vector DB) · Búsqueda Híbrida (Dense + Sparse)  │
│ SentenceTransformers (paraphrase-multilingual-MiniLM)     │
│ DeepSeek API (Generación de respuesta con contexto)       │
└────────────────────────────────────────────────────────────┘
```

---
## 🛠 Stack Tecnológico

### Frontend
| Tecnología | Versión | Propósito |
|:---|:---|:---|
| React | 19.x | Librería UI |
| Vite | 8.x | Bundler y dev server |
| Tailwind CSS | 4.x | Framework CSS utility-first |
| React Router DOM | 7.x | Enrutamiento SPA con rutas protegidas |
| @react-oauth/google | 0.13.x | Integración Google OAuth |
| Lucide React | 1.x | Iconografía SVG |

### Backend
| Tecnología | Versión | Propósito |
|:---|:---|:---|
| Python | 3.12+ | Lenguaje principal |
| FastAPI | 0.115+ | Framework API async |
| Uvicorn | 0.30+ | Servidor ASGI |
| SQLAlchemy | 2.x | ORM async (asyncpg) |
| asyncpg | 0.30+ | Driver PostgreSQL async |
| python-jose | 3.3+ | Firma y verificación JWT (HS256) |
| httpx | 0.27+ | Cliente HTTP async (Google userinfo) |
| python-dotenv | 1.x | Carga de variables de entorno |
| ChromaDB | 1.5.9 | Base de datos vectorial para contexto |
| SentenceTransformers | 5.5.1 | Embeddings multilingües (MiniLM-L12) |
| DeepSeek (SDK `openai`) | 1.x | Generación de respuestas con el modelo `deepseek-chat` |

### Infraestructura
| Tecnología | Versión | Propósito |
|:---|:---|:---|
| Docker / Docker Compose | 29.x | Contenedorización de servicios |
| PostgreSQL | 16 (Alpine) | Base de datos relacional |

---

## 📌 Requisitos Previos

Antes de clonar el proyecto, asegúrate de tener instalado:

- **Node.js** ≥ 22.12 y **npm** ≥ 10.x
- **Python** ≥ 3.12
- **Docker Desktop** (con Docker Compose incluido)
- **Git**

---

## ⚙ Instalación y Configuración

### 1. Clonar el repositorio

```bash
git clone https://github.com/PytricioPUCV/MARC-IA-Project.git
cd MARC-IA-Project
```

### 2. Configurar variables de entorno

#### Backend (`backend/.env`)

```bash
cp backend/.env.example backend/.env
```

Edita `backend/.env` con los valores reales:

```env
# Google OAuth 2.0
GOOGLE_CLIENT_ID=tu-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxxxxxxxxxxxxxxxxxx

# JWT
JWT_SECRET=cambia-esto-en-produccion-usa-un-secreto-largo-aleatorio

# Dominio institucional permitido
ALLOWED_DOMAIN=mail.pucv.cl

# PostgreSQL (Docker)
POSTGRES_USER=marcia
POSTGRES_PASSWORD=cambia-esta-password
POSTGRES_DB=marcia_db
DATABASE_URL=postgresql+asyncpg://marcia:cambia-esta-password@localhost:5432/marcia_db

# DeepSeek (vacío = modo offline, sin IA)
DEEPSEEK_API_KEY=sk-xxxxxxxx

# Flow.cl (pagos; usa el sandbox en desarrollo)
FLOW_API_KEY=tu-flow-api-key
FLOW_SECRET_KEY=tu-flow-secret-key
FLOW_URL=https://sandbox.flow.cl/api

# URLs de la aplicación
FRONTEND_URL=http://localhost:5173
BACKEND_URL=http://localhost:8000

# Administradores, separados por comas
ADMIN_EMAILS=admin@mail.pucv.cl
```

Si no vas a probar pagos, deja `FLOW_API_KEY` y `FLOW_SECRET_KEY` vacías: las cotizaciones quedan deshabilitadas.

La variable opcional `ENV_MODE` se define en la terminal (no en el archivo): con `ENV_MODE=demo` se carga primero `backend/.env.demo`.

#### Frontend (`frontend/.env`)

```env
VITE_GOOGLE_CLIENT_ID=tu-client-id.apps.googleusercontent.com
VITE_API_URL=http://localhost:8000
```

> ⚠️ **Importante:** Los archivos `.env` están excluidos del repositorio vía `.gitignore`. Nunca subas credenciales reales.

### 3. Levantar la base de datos (Docker)

```bash
docker compose up -d
```

Esto descarga la imagen `postgres:16-alpine`, crea el contenedor `marcia-postgres` y monta un volumen persistente para los datos.

Verifica que esté saludable:

```bash
docker ps
# Debe mostrar: marcia-postgres   Up X seconds (healthy)
```

### 4. Instalar dependencias del Backend

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
```

> La instalación incluye `chromadb` y `sentence-transformers` (con PyTorch), así que descarga varios cientos de MB; en Linux puede superar 1 GB. El modelo de embeddings se descarga la primera vez que se usa el chat.

### 5. Instalar dependencias del Frontend

```bash
cd frontend
npm install
```

---

## 🚀 Ejecución Local

Necesitas **3 terminales** (o usa Docker Desktop + 2 terminales):

### Terminal 1 — Base de datos

```bash
# Desde la raíz del proyecto
docker compose up -d
```

### Terminal 2 — Backend (FastAPI)

```bash
cd backend
venv\Scripts\activate          # Windows
uvicorn main:app --reload --port 8000
```

Al arrancar, el backend:
1. Se conecta a PostgreSQL via `asyncpg`
2. Ejecuta `init_db()` que crea automáticamente la tabla `users` si no existe
3. Queda disponible en `http://localhost:8000`

### Terminal 3 — Frontend (Vite)

```bash
cd frontend
npm run dev
```

Abre `http://localhost:5173` en tu navegador.

### Verificación rápida

```bash
# Health check del backend
curl http://localhost:8000/api/health
# → {"status":"ok"}

# Ver tablas en PostgreSQL
docker exec marcia-postgres psql -U marcia -d marcia_db -c "\dt"
# → Lista de tablas incluyendo "users"
```

---

## 📂 Estructura del Proyecto

```text
MARC-IA-Project/
├── docker-compose.yml          # Orquestación: PostgreSQL 16 + volumen
├── README.md
├── .gitignore
│
├── backend/
│   ├── .env                    # Variables de entorno (no versionado)
│   ├── .env.example            # Plantilla de variables de entorno
│   ├── requirements.txt        # Dependencias Python
│   ├── main.py                 # App FastAPI — endpoints, static files y lifespan
│   ├── database.py             # Motor async SQLAlchemy + get_db()
│   ├── models.py               # Entidades ORM (User, ChatSession, ChatLog, etc.)
│   ├── rag_engine.py           # Motor RAG (ChromaDB + DeepSeek)
│   └── venv/                   # Entorno virtual (no versionado)
│
├── frontend/
│   ├── .env                    # Variables Vite (no versionado)
│   ├── package.json
│   ├── vite.config.js          # Configuración Vite + proxy /api y /assets
│   ├── index.html
│   └── src/
│       ├── main.jsx            # Punto de entrada React
│       ├── App.jsx             # Router: PublicRoute + PrivateRoute
│       ├── index.css           # Estilos globales + design tokens
│       ├── contexts/
│       │   └── AuthContext.jsx # Estado global de autenticación
│       ├── components/
│       │   └── PrivateRoute.jsx# Guard de rutas protegidas
│       └── pages/
│           ├── LandingPage.jsx   # Página de inicio + login Google
│           ├── ChatDashboard.jsx # Dashboard principal de chat RAG
│           └── UserProfile.jsx   # Preferencias (ej: movilidad reducida)
│
├── documentos/                 # Base de conocimiento (archivos TXT/MD para el RAG)
│   └── Marc-IA Base de Conocimiento/
│
├── public_assets/              # Archivos estáticos públicos (servidos por backend)
│   └── building-images/        # Imágenes de fachadas de edificios institucionales
│
├── scripts/                    # Scripts de administración e indexación vectorial
│   ├── indexar_base_conocimiento.py
│   ├── indexar_por_lotes.py
│   └── procesar_chromadb.py
│
└── chroma_db_v2/               # Base de datos vectorial persistente de ChromaDB
```

---

## 🗄 Esquema de Base de Datos

### Tabla `users`

| Campo | Tipo | Restricciones | Descripción |
|:---|:---|:---|:---|
| `id` | `UUID` | PK, autogenerado | Identificador interno único |
| `email` | `VARCHAR(255)` | NOT NULL, UNIQUE INDEX | Correo institucional `@mail.pucv.cl` |
| `full_name` | `VARCHAR(255)` | NOT NULL | Nombre completo (de Google) |
| `avatar_url` | `VARCHAR(512)` | Nullable | URL foto de perfil de Google |
| `role` | `VARCHAR(50)` | NOT NULL, default `ESTUDIANTE` | Rol de acceso (RBAC) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Fecha de primer registro |

---

## 🔌 API Endpoints

### `POST /api/auth/google`

Autentica un usuario con Google OAuth y retorna un JWT propio.

**Request Body:**
```json
{
  "access_token": "ya29.a0AfH6S..."
}
```

**Response (200):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "nombre.apellido@mail.pucv.cl",
    "name": "Nombre Apellido",
    "picture": "https://lh3.googleusercontent.com/...",
    "role": "ESTUDIANTE"
  }
}
```

**Errores:**
| Código | Detalle |
|:---|:---|
| `401` | Token de Google inválido |
| `403` | Correo no pertenece a `@mail.pucv.cl` |
| `503` | PostgreSQL no disponible |

### `POST /api/chat`

Envía una consulta al motor RAG para obtener una respuesta basada en los documentos institucionales.

**Request Body:**
```json
{
  "mensaje": "¿Cuáles son los requisitos para la reincorporación?"
}
```

**Response (200):**
```json
{
  "respuesta": "Para la reincorporación debes cumplir...",
  "documentos": [
    {
      "titulo": "13_Reincorporacion",
      "documento": "Fragmento del texto...",
      "distancia": 0.354
    }
  ]
}
```

### `GET /api/health`

Health check del servicio.

**Response (200):**
```json
{
  "status": "ok"
}
```

---

## 🔐 Flujo de Autenticación

```
┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
│  Usuario  │     │ Frontend │     │ Backend  │     │  Google  │
└────┬─────┘     └────┬─────┘     └────┬─────┘     └────┬─────┘
     │  Click Login   │                │                 │
     │───────────────►│                │                 │
     │                │  OAuth popup   │                 │
     │                │───────────────────────────────► │
     │                │                │  access_token   │
     │                │◄───────────────────────────────│
     │                │  POST /api/auth/google          │
     │                │───────────────►│                 │
     │                │                │  GET /userinfo  │
     │                │                │────────────────►│
     │                │                │  email, name    │
     │                │                │◄────────────────│
     │                │                │                 │
     │                │                │ ┌─────────────┐ │
     │                │                │ │ Upsert User │ │
     │                │                │ │ PostgreSQL  │ │
     │                │                │ └─────────────┘ │
     │                │                │                 │
     │                │  JWT + user    │                 │
     │                │◄───────────────│                 │
     │  Redirect /chat │               │                 │
     │◄────────────────│               │                 │
```

1. El usuario hace click en **"Continuar con Google"** en la Landing Page
2. Google retorna un `access_token` al frontend
3. El frontend envía el token al backend (`POST /api/auth/google`)
4. El backend valida el token contra la API de Google y verifica el dominio `@mail.pucv.cl`
5. Ejecuta un **Upsert** en PostgreSQL: si el usuario ya existe, actualiza nombre/foto; si no, lo registra
6. Firma un **JWT propio** que incluye el `user_id` (UUID de la BD), rol y datos del usuario
7. El frontend almacena el JWT en `localStorage` y redirige a `/chat`

---

## 💡 Flujo de Sugerencias

1. Desde **Sugerencias y reportes**, una persona con sesión envía un título y una descripción. Queda como *Pendiente*.
2. Un administrador la revisa en la pestaña **Sugerencias** del panel.
3. Si la **valida**, se genera un documento en `99_Reportes_Validados`, se reindexa ChromaDB y MARC-IA puede usarlo en sus respuestas.
4. Si la **rechaza**, no se publica ni se indexa.

![Envío de una sugerencia y su llegada como pendiente al panel de administración](docs/marc-ia-sugerencia.gif)

*El panel de administración que aparece al final todavía no tiene el diseño nuevo. El correo de la cuenta está tapado.*

---

## 🐳 Comandos Docker Útiles

```bash
docker compose up -d            # Levantar PostgreSQL en background
docker compose down             # Detener contenedores
docker compose down -v          # Detener + eliminar datos persistidos
docker compose logs db          # Ver logs del contenedor
docker compose ps               # Estado de los servicios

# Acceder a la consola SQL
docker exec -it marcia-postgres psql -U marcia -d marcia_db

# Consultar usuarios registrados
docker exec marcia-postgres psql -U marcia -d marcia_db -c "SELECT id, email, role, created_at FROM users;"
```

---

## 🧪 Tests y CI

### Backend (pytest)

Con el entorno virtual activado:

```bash
cd backend
pip install -r requirements.txt -r requirements-dev.txt
pytest
```

Los tests no necesitan PostgreSQL, ChromaDB, claves de API ni archivos `.env`: la base de datos y los servicios externos se reemplazan por dobles de prueba.

`backend/check_sessions.py` es una verificación manual aparte, que sí requiere la base de datos y un `.env` configurado.

Para ejecutar solo los tests basta con `requirements-ci.txt`, que omite las dependencias pesadas de IA.

### Frontend (lint, tests y build)

```bash
cd frontend
npm ci
npm run lint
npm test
npm run build
```

### Pipeline

GitHub Actions ([`ci.yml`](.github/workflows/ci.yml)) se ejecuta en cada push y pull request hacia `main`:

| Job | Entorno | Qué valida |
|:---|:---|:---|
| `backend` | Python 3.12 (`requirements-ci.txt`) | Schemas Pydantic, motor RAG, servicio de documentos, cliente de Flow, autenticación, control de acceso y endpoints de la API |
| `frontend` | Node 22 | Reglas de ESLint, tests de sesión con Vitest y build de producción con Vite |

---

## 👥 Equipo

**Grupo 5 — Taller de Ingeniería de Software, PUCV**

| Integrante | Rol |
|:---|:---|
| Patricio Hernández | Project Manager, Desarrollador Full Stack |
| Sebastián Sandoval | Tech Lead, Responsable de Gobierno de Datos |
| Joaquín Saldivia | Scrum Master, Desarrollador Backend |
| Rigoberto Canales | Ingeniero en Testing y Pruebas de Software, Aseguramiento de Calidad (QA) |
| Isidora Gárate | Diseño UX, Diseño UI y Desarrollador Frontend |
| Juan Pablo Pizarro | DevSecOps, Especialista en Datos |
| Matías Pardo | Encargado de IA, Administrador de Base de Datos (DBA) |
| Bastian Mejías | Arquitecto de Software, DevOps, Desarrollador Full Stack |

---

<div align="center">

*Pontificia Universidad Católica de Valparaíso · 2026*

</div>

