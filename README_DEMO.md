# Guía de Ejecución y Configuración: Demo Expo MARC-IA

Esta guía detalla los pasos exactos para levantar el proyecto **MARC-IA** mañana en la expo de software, permitiendo que usuarios externos accedan mediante una URL pública desde sus dispositivos móviles/notebooks de forma segura y estable.

---

## 📌 Configuración Rápida de Entornos (Local vs Demo)

El proyecto está preparado para funcionar en dos modos sin que tengas que sobreescribir tus configuraciones:

| Modo | Frontend | Backend | Carga de Entorno | Comando Frontend | Comando Backend |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A) Local** | `http://localhost:5173` | `http://localhost:8000` | `.env.local` / `.env` | `npm run dev` | `uvicorn main:app --reload` |
| **B) Demo** | *URL Pública Túnel* | `http://localhost:8000` *(Túnel redirecciona aquí)* | `.env.demo` | `npm run dev -- --mode demo` | `$env:ENV_MODE="demo"; uvicorn main:app --reload` |

---

## ⚙️ Pasos Previos en Google Cloud Console (OAuth)

Para que el login de Google funcione desde dispositivos externos, Google exige que el origen web esté registrado:

1. Ve a la [Consola de APIs de Google Cloud](https://console.cloud.google.com/apis/credentials).
2. Selecciona tu proyecto **MARC-IA**.
3. Edita la credencial del **Cliente OAuth 2.0** que estás usando.
4. En **Orígenes autorizados de JavaScript**, asegúrate de agregar las siguientes URLs:
   - `http://localhost:5173` (Desarrollo local)
   - `http://127.0.0.1:5173` (Desarrollo local alternativo)
   - **`https://<TU-TUNEL-FRONTEND>.trycloudflare.com`** *(La URL pública real generada para tu frontend mañana)*
   - **`https://<TU-TUNEL-FRONTEND>.ngrok-free.app`** *(Si utilizas ngrok como Plan B)*
5. **IMPORTANTE**: No agregues la URL pública del backend en esta sección. Solo van las URLs del frontend desde donde el usuario inicia el flujo de login.
6. Guarda los cambios. *(Google suele tardar de 1 a 5 minutos en aplicar los cambios de dominio, ten paciencia)*.

---

## 🚀 Guía de Ejecución Paso a Paso (Para la Expo)

### Paso 1: Iniciar los Túneles Públicos
Levantaremos dos túneles separados. Recomendamos **Cloudflare Quick Tunnels** ya que no requieren crear una cuenta ni iniciar sesión, y proveen URLs HTTPS estables de forma gratuita.

Abre **dos terminales distintas** en tu computador y ejecuta:

#### 1. Túnel para el Backend (Puerto 8000)
```powershell
npx free-tunnel --port 8000
```
> [!NOTE]
> Copia la URL pública generada (ej. `https://XXXX.trycloudflare.com`). **Esta será tu URL_TUNEL_BACKEND**.

#### 2. Túnel para el Frontend (Puerto 5173)
```powershell
npx free-tunnel --port 5173
```
> [!NOTE]
> Copia la URL pública generada (ej. `https://YYYY.trycloudflare.com`). **Esta será tu URL_TUNEL_FRONTEND**. Esta es la URL que compartirás con los usuarios o pondrás en el código QR.

---

### Paso 2: Actualizar los archivos `.env.demo`
Abre tu editor de código y actualiza los marcadores de posición con las URLs reales que acabas de copiar:

1. En **`frontend/.env.demo`**:
   ```env
   VITE_GOOGLE_CLIENT_ID=865431480326-pk4li5rh1s1ncn01u2d4ivid2p1hvqag.apps.googleusercontent.com
   VITE_API_URL=https://XXXX.trycloudflare.com
   ```
   *(Reemplaza con tu URL_TUNEL_BACKEND)*

2. En **`backend/.env.demo`**:
   ```env
   # (Mantén las demás variables intactas)
   FRONTEND_URL=https://YYYY.trycloudflare.com
   ```
   *(Reemplaza con tu URL_TUNEL_FRONTEND)*

---

### Paso 3: Levantar los Servicios Locales en Modo Demo

#### 1. Levantar el Backend FastAPI
En la carpeta `backend/` (usando PowerShell):
```powershell
$env:ENV_MODE="demo"
uvicorn main:app --reload --port 8000
```

#### 2. Levantar el Frontend Vite
En la carpeta `frontend/` (usando PowerShell):
```powershell
npm run dev -- --mode demo
```

---

## 🧪 Checklist de Validación Rápida

1. **Verificar Salud del Backend**:
   - Entra desde tu navegador a: `https://XXXX.trycloudflare.com/api/health`
   - Debes obtener: `{"status":"ok","ok":true}`
2. **Acceso desde el Computador**:
   - Entra a la URL pública del frontend `https://YYYY.trycloudflare.com`.
3. **Acceso desde el Celular**:
   - Apaga el Wi-Fi en tu celular para usar datos móviles (4G/5G).
   - Escanea el código QR de tu URL pública del frontend.
   - Deberías ver la landing page de MARC-IA cargando instantáneamente.
4. **Probar Autenticación**:
   - Inicia sesión con tu correo `@mail.pucv.cl`.
   - Si lanza error de origen, valida que hayas copiado correctamente la URL del frontend en la Consola de Google Cloud Console y espera un par de minutos.
5. **Probar Funcionalidades**:
   - Envía un mensaje en el Chatbot y valida la respuesta.
   - Crea una sesión nueva y elimínala para validar persistencia en base de datos.
   - Accede a `/admin` y valida que cargue el panel de administración.

---

## 🛠️ Plan B: Contingencias y Diagnóstico

### A) Si falla Cloudflare Quick Tunnels
Si `free-tunnel` se cae, da timeouts o no conecta, utiliza **ngrok**:

1. Descarga e instala ngrok si no lo tienes.
2. Abre dos terminales y ejecuta:
   ```powershell
   # Terminal 1 (Backend)
   ngrok http 8000
   
   # Terminal 2 (Frontend)
   ngrok http 5173
   ```
3. Copia las nuevas URLs `https://xxxx.ngrok-free.app` y actualiza los archivos `.env.demo` correspondientes.
4. Actualiza "Orígenes autorizados de JavaScript" en Google Cloud Console con la nueva URL de ngrok del frontend.

### B) Si falla el Login de Google OAuth por dominios/orígenes
Si el login de Google se queda cargando o muestra un error como `idpiframe_initialization_failed` o `Origin mismatch`:
1. Revisa detenidamente que la URL del frontend en la barra de direcciones coincida **exactamente** con la configurada en Google Cloud Console (incluyendo `https://` y que no tenga barra `/` al final).
2. Si el cambio es reciente, espera 5 minutos o prueba en una pestaña de incógnito para saltar la caché de sesión de Google.

### C) Diagnóstico de errores de red (CORS / 504 Gateway Timeout)
- **Error 504**: El túnel del backend no está respondiendo. Verifica que tu proceso de terminal de FastAPI (`uvicorn`) no se haya caído y que no muestre errores en consola.
- **Error CORS**: Significa que la petición llegó al backend, pero la URL de origen no fue aceptada. En MARC-IA ya agregamos soporte dinámico para cualquier subdominio de `trycloudflare.com`, `ngrok-free.app` y `ngrok.io`. Verifica que estés usando HTTPS en ambos lados.
