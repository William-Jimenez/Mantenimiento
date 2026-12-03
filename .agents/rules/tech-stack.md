# Regla Técnica: Pila Tecnológica del Proyecto (ECC Tech Stack)

## 1. Frontend
- **React 19 & TypeScript (modo estricto):** Componentes funcionales con tipado explícito.
- **Vite 8 (Node `>=22.12.0`):** Bundler configurado en `vite.config.ts` con middleware API integrado en desarrollo.
- **Tailwind CSS v4 y Design System Mercury (`src/index.css`, `src/components/CommonUI.tsx`):** Tokens semánticos para Modo Oscuro (*Onyx* `#171721` / *Graphite* `#1e1e2a` / *Ivory* `#ededf3` / *Cobalt* `#5266eb`) y Modo Claro (*Alpine Mist*), verificados WCAG 2.2 AA, con fuentes `Inter` (pesos intermedios `360–530`) y `JetBrains Mono`.
- **Three.js (`SpaceMaintenanceHero3D`):**
  - Escena 3D orbital en portada (`src/screens/LoginScreen.tsx`) con carga diferida (`lazy`) y respaldo en Canvas 2D.
  - Sin controles de zoom; respetuosa de `prefers-reduced-motion`, con pausa fuera de pantalla y `renderer.dispose()` al desmontar.

## 2. Servidor Intermedio y Producción Node
- **Express 4 (`src/server/apiApp.ts`):** API REST con RBAC (`ADMINISTRADOR`, `EMPLEADO`, `CLIENTE`), límite JSON de `15mb` para evidencias Base64, endpoint `GET /api/health` y manejo estructurado de errores (`400`, `401`, `403`, `404`, `409`, `413`, `500`).
- **`src/server/productionServer.ts`:** Servidor unificado SPA (`dist/`) + API REST (`/api`) con `trust proxy` y cierre elegante ante `SIGTERM`.
- **Empaquetado:** `npm.cmd run build:render` compila Vite (`dist/`) y empaqueta `server.cjs` y `server.mjs` con `esbuild`.

## 3. Despliegue en Render e IIS
- **Render (Nube):** Blueprint en `render.yaml` (`plan: free`, rama `main`, `healthCheckPath: /api/health`, `NODE_VERSION=22.14.0`, `.node-version`, `.npmrc` con `legacy-peer-deps=true`).
- **IIS (Windows Server):** Plantillas en `iis/` y scripts `scripts/deploy-iis.ps1` / `scripts/install-url-rewrite.ps1`.

## 4. Backend Empresarial Opcional
- **Spring Boot 3.4 (Java 21):** Arquitectura en capas (`controller`, `service`, `repository`, `entity`, `dto`) en `backend/`.
- **PostgreSQL 16:** Base de datos relacional definida en `docker-compose.yml` y `backend/sql/schema-postgresql.sql`.
