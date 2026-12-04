# OrbitaOps — Plataforma de Solicitudes de Mantenimiento

Aplicación web para registrar, asignar, dar seguimiento y analizar solicitudes de mantenimiento de equipos, instalaciones, maquinaria y herramientas con control de acceso basado en roles (`ADMINISTRADOR`, `EMPLEADO` y `CLIENTE`).

---

## 1. Visión General de la Arquitectura

El repositorio contiene **tres piezas diferenciadas** que conviene entender antes de modificar cualquier archivo:

1. **Frontend SPA (`src/`):** React 19 + TypeScript + Vite 8 + Tailwind CSS v4. Utiliza `AppContext` (`src/context/AppContext.tsx`) con estado optimista en `localStorage` (`plataforma_mantenimiento_v2`) sincronizado con la API REST mediante el cliente HTTP tipado `src/services/apiClient.ts` (`fetch()` + `Authorization: Bearer <token>`, configurable con `VITE_API_BASE_URL` y degradación local si la API no está disponible).
2. **API REST en Memoria con Express (`src/server/apiApp.ts`):** Implementa las reglas RBAC, autenticación y ciclo de vida de solicitudes sobre un `BackendStore` en memoria. Se monta como middleware en Vite (`vite.config.ts`) en desarrollo, se empaqueta en `src/server/productionServer.ts` para producción/IIS, y es la base que valida la suite `tests/rbac.test.ts`.
3. **Backend Spring Boot + PostgreSQL (`backend/`):** API REST Java 21 / Spring Boot 3.4 con JWT stateless, BCrypt, 12 entidades JPA y PostgreSQL 16 (o H2 en el perfil `test`).

> Para detalles técnicos internos de módulos críticos, decisiones de diseño y flujos de datos, consulta [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

---

## 2. Estructura del Repositorio

```text
├── .agents/                  # Reglas del proyecto e instintos ECC (tech-stack, workflow, QA)
├── backend/                  # API Java 21 / Spring Boot 3.4 + PostgreSQL 16
│   ├── sql/                  # DDL de creación e índices (schema-postgresql.sql)
│   ├── src/main/java/.../    # Controladores, entidades JPA, seguridad JWT, servicios
│   └── src/main/resources/   # application.yml (PostgreSQL) y application-test.yml (H2)
├── docs/                     # Documentación técnica, SRS, UML, ER, endpoints e IIS
├── iis/                      # Plantillas web.config para despliegue en IIS
├── postman/                  # Colección y entorno Postman para Spring Boot (puerto 8080)
├── public/assets/aistudio/   # Artefactos de diseño previos (no referenciados en runtime)
├── scripts/                  # Scripts de QA (jules-qa-runner.ts, ecc-verify.ts) y despliegue IIS (.ps1)
├── src/                      # Frontend React + servidor Express en memoria
│   ├── components/           # Layout, componentes UI comunes y escenas 3D/Canvas
│   ├── context/              # Estado global y persistencia (AppContext.tsx)
│   ├── data/                 # Datos semilla (seed.ts)
│   ├── i18n/                 # Diccionario bilingüe ES/EN (translations.ts)
│   ├── screens/              # Pantallas de la aplicación (P-01 a P-16)
│   ├── server/               # apiApp.ts (Express) y productionServer.ts (IIS/Node)
│   ├── services/             # Reglas de negocio (domainRules.ts) y PBKDF2 (passwordSecurity.ts)
│   └── types/                # Contratos TypeScript del dominio (domain.ts)
├── tests/                    # Suites RBAC, integración, funcionales y usabilidad (25 casos)
├── .node-version             # Versión Node para Render (22.14.0)
├── .npmrc                    # Configuración npm (legacy-peer-deps=true)
├── render.yaml               # Blueprint de despliegue en Render (plan free)
├── AGENTS.md                 # Reglas mandatorias para agentes autónomos
└── CLAUDE.md                 # Directrices de proyecto, comandos y estándares ECC
```

### Funcionalidades del MVP
* **Acceso, registro y recuperación:** portada espacial con escena 3D orbital (`SpaceMaintenanceHero3D`), ventana modal de inicio de sesión/autorregistro, recuperación en 2 pasos (OTP de 6 dígitos) y cambio obligatorio de clave temporal.
* **Control de acceso por roles (RBAC):** `ADMINISTRADOR` (gestión global, asignación, IA y catálogos), `EMPLEADO` técnico (bandeja de asignaciones y registro de trabajo) y `CLIENTE` (radicación y seguimiento de solicitudes propias con privacidad de datos internos).
* **Ciclo de vida de solicitudes:** creación con validaciones de negocio, adjunción de evidencias (JPEG/PNG hasta 5 MB, PDF hasta 10 MB con firma binaria y SHA-256), asignación de técnicos, transiciones de estado controladas e historial cronológico auditado.
* **Clasificación asistida por IA:** integración con `@google/genai` (`gemini-2.5-flash`) cuando `GEMINI_API_KEY` está configurada, con degradación automática a clasificación determinista local y revisión administrativa (`ACEPTADO` / `MODIFICADO` / `DESCARTADO`).
* **Administración y experiencia de usuario:** CRUD de empleados, usuarios, recursos y categorías, cambio de tema Oscuro/Claro (WCAG 2.2 AA) e idioma ES/EN.

---

## 3. Puesta en Marcha en Local

### Requisitos Previos
* **Frontend y pruebas Node:** Node.js `>=22.12.0` (recomendado `22.14.0` como en `.node-version`, validado en Windows con v26.13.1) y `npm` (en Windows PowerShell usar `npm.cmd` si la política de ejecución bloquea scripts `.ps1`).
* **Backend Java (opcional):** Docker Desktop, o bien JDK 21 + Maven + PostgreSQL 16.

### Variables de Entorno
Copia la plantilla base antes de iniciar:

```powershell
Copy-Item .env.example .env
```

Variables definidas en `.env.example`:
* `PORT`: Puerto HTTP del servidor Node/Express (por defecto `3000`; Render lo inyecta automáticamente).
* `GEMINI_API_KEY`: Opcional; habilita inferencia multimodal real con `@google/genai` (`gemini-2.5-flash`) en `src/services/geminiAiService.ts`. Sin clave configurada, el servidor degrada automáticamente al clasificador determinista local.
* `VITE_API_BASE_URL`: Opcional; déjala vacía para consumir el mismo origen (`/api/*`) en Vite dev, Render o IIS.
* `APP_URL`: URL pública donde se aloja la aplicación (ej. `http://localhost:3000` o `https://plataforma-mantenimiento.onrender.com`).
* `JULES_API_KEY`: Opcional; habilita el reporte remoto a `@google/jules-sdk` al ejecutar `npm.cmd run test:jules`.
* `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `BACKEND_PORT`, `JWT_SECRET`, `JWT_EXPIRATION_MS`: Configuración para `docker-compose.yml` y el backend Spring Boot.

### Instalación, Ejecución y Pruebas

```powershell
# 1. Instalar dependencias (.npmrc activa legacy-peer-deps=true automáticamente)
npm.cmd install --legacy-peer-deps

# 2. Levantar servidor de desarrollo (Frontend + middleware /api en puerto 3000)
npm.cmd run dev

# 3. Verificación de tipos TypeScript
npm.cmd run lint

# 4. Ejecutar suites RBAC, integración, funcionales y usabilidad (25 pruebas)
npm.cmd test

# 5. Ejecutar validación QA con Jules (obligatoria en rama qa)
npm.cmd run test:jules

# 6. Ejecutar verificación integral de ECC (documentación, tipos y 25 pruebas)
npm.cmd run ecc:verify

# 7. Compilar frontend (dist/) y servidor de producción (server.cjs / server.mjs)
npm.cmd run build:render

# 8. Levantar servidor de producción (simulación exacta de Render)
npm.cmd run start:render
```

Para desplegar y abrir el proyecto en **Render** (usando el Blueprint [render.yaml](render.yaml)):
1. En [Render](https://dashboard.render.com), selecciona **New + > Blueprint** y conecta este repositorio (`main`).
2. Render detectará automáticamente `render.yaml`, `.node-version` (`22.14.0`) y `.npmrc` (`legacy-peer-deps=true`), ejecutará `npm install --include=dev --legacy-peer-deps && npm run build:render` y levantará `npm run start:render` con *health check* en `/api/health`.
3. Opcionalmente configura `GEMINI_API_KEY` si deseas habilitar el análisis con Google Gemini (sin ella, la aplicación funciona completamente con respaldo local).
4. *Persistencia en Render (PostgreSQL):* [render.yaml](render.yaml) provisiona automáticamente una base de datos gestionada **PostgreSQL** (`plataforma-mantenimiento-db`) e inyecta `DATABASE_URL` en el servicio web. El servidor Express (`src/server/productionServer.ts` + `src/server/storePersistence.ts`) crea la tabla `app_state_snapshot`, hidrata el estado al iniciar y guarda automáticamente cada alta o cambio de usuarios, técnicos, empleados, recursos y solicitudes, manteniéndolos entre reinicios y despliegues. Si ya tenías el servicio web creado sin Blueprint, crea una base PostgreSQL en Render y pega su **Internal Database URL** en la variable `DATABASE_URL` del servicio web.

Para levantar el backend Java con PostgreSQL en contenedores:

```powershell
docker compose up -d --build
```

Para pasos detallados de navegador, Postman e IIS, consulta [COMO_VER_EL_PROYECTO.md](COMO_VER_EL_PROYECTO.md) y [docs/DESPLIEGUE_IIS.md](docs/DESPLIEGUE_IIS.md).

---

## 4. Flujo de Trabajo y Ramas (`AGENTS.md`)

El repositorio sigue un ciclo estricto de 3 ramas:
1. **`dev`**: Desarrollo y ejecución de `npm test`.
2. **`qa`**: Integración desde `dev` y validación obligatoria con `npm run test:jules` hasta obtener `✅ APROBADO`.
3. **`main`**: Producción estable; recibe cambios únicamente tras la aprobación en `qa`, seguida de `git push` de las tres ramas.

---

## 5. Incoherencias y Artefactos sin Uso Detectados

Al revisar el proyecto completo se detectaron los siguientes puntos que conviene tener presentes para no asumir comportamientos erróneos:

1. **Sincronización híbrida Frontend–API:** `AppContext.tsx` sincroniza login, registro, creación/actualización de solicitudes, asignaciones, trabajo técnico y análisis IA con `src/server/apiApp.ts` vía `src/services/apiClient.ts`, manteniendo respaldo en `localStorage` para operación sin conexión o despliegue estático puro.
2. **Diferencia de contratos entre `apiApp.ts` y Spring Boot (`backend/`):** Ambos implementan el dominio pero con rutas y payloads distintos (por ejemplo, `apiApp.ts` expone `/api/admin/usuarios` y `/api/auth/recovery/send-code`, mientras Spring Boot expone `/api/usuarios` y `/api/auth/password-reset/request`).
3. **Análisis IA en backend Java (`backend/`):** El servicio Node (`src/services/geminiAiService.ts`) ya integra `@google/genai` (`gemini-2.5-flash`) con fallback local, mientras que `SolicitudService.java` en Spring Boot mantiene inferencia determinista por palabras clave.
4. **Motor de base de datos en `docs/SRS.md`:** La sección 3.1.3 de `docs/SRS.md` menciona `MySQL versión 8.4 LTS`, pero toda la implementación (`docker-compose.yml`, `backend/pom.xml`, `backend/sql/schema-postgresql.sql` y `application.yml`) utiliza **PostgreSQL 16** (y H2 en el perfil `test`).
5. **Archivos heredados sin uso en runtime:**
   * `public/assets/aistudio/` (`DESIGN_108d1fc9.md`, `PLAN_3f23d407.md`, `PRD_646e0193.md`, `TRD_14ce0cc8.md`, `User-Flow_6171f652.md`, `theme_95eb8a8d.css`) no está referenciado en `src/` ni en `index.html`.

---

## 6. Índice de Documentación

| Documento | Propósito |
| :--- | :--- |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | Diseño interno de módulos complejos, reglas de dominio, seguridad y pruebas |
| [docs/documentacion_endpoints.md](docs/documentacion_endpoints.md) | Contrato técnico de endpoints REST (Spring Boot y `apiApp.ts`) |
| [docs/DESPLIEGUE_IIS.md](docs/DESPLIEGUE_IIS.md) | Despliegue en Windows Server / IIS (`ReverseProxy`, `iisnode`, `StaticSpa`, `NativeNoModules`) |
| [COMO_VER_EL_PROYECTO.md](COMO_VER_EL_PROYECTO.md) | Guía práctica de ejecución en Windows, Postman y Docker |
| [docs/SRS.md](docs/SRS.md) | Especificación de requerimientos e Historias de Usuario (`HU-01` a `HU-20`) |
| [docs/modelo_entidad_relacion.md](docs/modelo_entidad_relacion.md) | Modelo entidad-relación de la base de datos |
| [docs/diagrama_uml.md](docs/diagrama_uml.md) | Diagramas UML de casos de uso y secuencia |
| [AGENTS.md](AGENTS.md) | Reglas de flujo de 3 ramas, QA con Jules y mantenimiento documental |
| [CLAUDE.md](CLAUDE.md) | Guía de proyecto, comandos y estándares de desarrollo ECC |
| [.agents/rules/](.agents/rules/) | Reglas modulares de arquitectura, pruebas y calidad para agentes |
