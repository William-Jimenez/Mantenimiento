# CLAUDE.md - Guía de Proyecto y Normas ECC (Everything Claude Code)

Este repositorio utiliza el estándar de desarrollo asistido por agentes **ECC (Everything Claude Code / Antigravity Harness)** junto con la suite de validación **Jules QA**.

---

## 1. Visión General del Proyecto

Plataforma empresarial para la gestión de solicitudes de mantenimiento de equipos tecnológicos, instalaciones, maquinaria y herramientas: radicación con evidencias, asignación de técnicos, registro de trabajo realizado, auditoría de estados, análisis asistido por IA y administración de usuarios, empleados, recursos y categorías.

- **Frontend:** React 19, TypeScript (modo estricto), Vite 8, Tailwind CSS v4 (sistema visual Mercury con `Inter` y `JetBrains Mono`), Motion, Lucide Icons y Three.js (`SpaceMaintenanceHero3D` en portada con acceso por ventana modal).
- **Servidor Producción / Render / IIS:** Express 4 (`src/server/productionServer.ts`, `src/server/apiApp.ts`), empaquetado con `esbuild` en `server.mjs` (Render/ESM) y `server.cjs` (IIS/CJS), compatible con Node `>=22.12.0` (`22.14.0` en `.node-version` y `render.yaml`).
- **Backend Empresarial Opcional:** Spring Boot 3.4 (Java 21 LTS), Spring Data JPA, PostgreSQL 16 (ver `docker-compose.yml` y `backend/`).
- **Seguridad & RBAC:** Control de acceso basado en roles reales **`ADMINISTRADOR`**, **`EMPLEADO`** (técnico) y **`CLIENTE`** en rutas frontend y endpoints API.

---

## 2. Comandos Esenciales de Desarrollo

> **Nota para Windows/PowerShell:** Utilizar siempre `npm.cmd` o `powershell -ExecutionPolicy Bypass`.

| Comando | Acción |
| :--- | :--- |
| `npm.cmd run dev` | Inicia el servidor de desarrollo Vite + API Express en puerto `3000`. |
| `npm.cmd run build` | Compila los assets de frontend en `dist/`. |
| `npm.cmd run build:server` | Genera los bundles del servidor de producción (`server.cjs` y `server.mjs`). |
| `npm.cmd run build:render` | Compila frontend (`dist/`) y servidor (`server.mjs` / `server.cjs`) para Render. |
| `npm.cmd run start:render` | Ejecuta el servidor de producción ESM (`node server.mjs`) en `0.0.0.0:$PORT`. |
| `npm.cmd start` | Alias de arranque en producción (`node server.mjs`). |
| `npm.cmd run start:cjs` | Arranca el bundle CommonJS (`node server.cjs`, útil para IIS). |
| `npm.cmd run clean` | Limpia `dist/`, `server.cjs` y `server.mjs` de forma multiplataforma. |
| `npm.cmd run lint` | Ejecuta validación estática de tipos TypeScript (`tsc --noEmit`). |
| `npm.cmd test` | Ejecuta las suites RBAC, integración, funcionales y de usabilidad (`tsx --test`). |
| `npm.cmd run test:jules` | Ejecuta el runner formal de aseguramiento de calidad con reporte para Jules. |
| `npm.cmd run ecc:verify` | Verificación integral ECC (documentación, tipos y todas las suites de pruebas). |
| `npm.cmd run deploy:iis` | Despliega y configura el sitio en Internet Information Services (IIS). |

---

## 3. Flujo de Ramas Obligatorio (`dev` -> `qa` -> `main`)

Todo agente o desarrollador que opere en este repositorio debe respetar estrictamente el ciclo de 3 ramas:

1. **Rama `dev` (Desarrollo):**
   - Todos los cambios, componentes o correcciones inician aquí.
   - Ejecutar y mantener pasando `npm.cmd run lint` y `npm.cmd test`.
2. **Rama `qa` (Aseguramiento de Calidad):**
   - Se integran los cambios terminados de `dev`.
   - **Mandatorio:** Ejecutar `npm.cmd run test:jules`.
   - Solo avanzar si el veredicto reporta `✅ APROBADO`.
3. **Rama `main` (Producción / Estable):**
   - Se integran los cambios validados de `qa`.
   - Sincronizar inmediatamente todas las ramas con el remoto: `git push origin dev qa main`.

---

## 4. Estándares de Código y Directrices ECC

1. **Tipado Estricto:** Prohibido el uso de `any` sin justificación explícita. Modelar contratos con interfaces TypeScript o DTOs.
2. **Sin Fallos Silenciosos:** Todo bloque `try/catch` debe propagar el error o devolver un código HTTP representativo (`400`, `401`, `403`, `404`, `409`, `413`, `500`) con mensaje descriptivo en JSON.
3. **Portada 3D (`SpaceMaintenanceHero3D`):**
   - Renderizado responsivo y suave (`requestAnimationFrame`), sin controles de zoom y respetando `prefers-reduced-motion`.
   - Pausa automática fuera de pantalla o en pestañas inactivas y limpieza completa de geometrías, materiales y `renderer.dispose()` al desmontar.
4. **Mantenimiento Autónomo de Documentación:**
   - Si una tarea modifica endpoints, arquitectura, despliegue o flujos, actualizar la documentación (`README.md`, `COMO_VER_EL_PROYECTO.md`, `docs/ARQUITECTURA.md`, `docs/documentacion_endpoints.md`, `.env.example`) en la misma tarea sin pedir confirmación previa.
   - Mantener el idioma, formato y terminología existentes.

---

## 5. Estructura de Reglas `.agents/`

El repositorio expone reglas especializadas en `.agents/rules/`:
- `tech-stack.md`: Pautas de React 19, Tailwind v4, Express, Render, IIS, Spring Boot y Three.js.
- `code-standards.md`: Convenciones de nomenclatura, inmutabilidad y calidad.
- `testing-qa.md`: Pruebas RBAC, integración, funcionales, usabilidad y protocolo Jules SDK.
- `branch-workflow.md`: Procedimiento detallado de git y sincronización.
