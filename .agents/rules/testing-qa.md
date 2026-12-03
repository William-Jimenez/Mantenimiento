# Regla de Pruebas: Aseguramiento de Calidad y Jules QA

## 1. Estrategia de Pruebas
- **Suites Automatizadas:** Implementadas con el runner nativo de Node.js (`tsx --test`) en:
  - `tests/rbac.test.ts` (control de acceso por roles, registro, recuperación de contraseña, i18n, estructura Spring Boot y criterios HU-01 a HU-20).
  - `tests/integration.test.ts` (integración end-to-end `MaintenanceApiClient` <-> `apiApp.ts` <-> `geminiAiService.ts`).
  - `tests/mvp-functional-usability.test.ts` (salud `/api/health`, JSON `404`/`400`, carga de evidencias > 150 KB y firma binaria, privacidad del historial para `CLIENTE`, configuración Render, contraste WCAG 2.2 AA, i18n y contratos UX).
- **Cobertura de Casos Críticos:**
  - Control de acceso por roles reales (`ADMINISTRADOR`, `EMPLEADO`, `CLIENTE`).
  - Ciclo de vida de solicitudes de mantenimiento (radicación, evidencias, análisis IA, asignación, trabajo técnico, cierre, cancelación y rechazo).
  - Gestión de recursos, empleados, usuarios y categorías.
  - Manejo de contingencias (`400`, `401`, `403`, `404`, `409`, `413`).

## 2. Runner Jules QA
- Archivo: `scripts/jules-qa-runner.ts`.
- Ejecución: `npm.cmd run test:jules` (o `npm.cmd run test:qa`).
- Conexión opcional con `@google/jules-sdk` mediante `JULES_API_KEY` en `.env`.
- Si la clave no está presente, ejecuta la verificación local completa garantizando que el flujo no se interrumpa.
