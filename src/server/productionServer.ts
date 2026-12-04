import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createApiApp, createInitialBackendStore } from './apiApp';
import { createStorePersistence } from './storePersistence';

dotenv.config();

// Compatibilidad cruzada CJS / ESM para calcular el directorio base de dist
const rootDir = process.cwd();
const distPath = path.resolve(rootDir, 'dist');
const indexHtmlPath = path.join(distPath, 'index.html');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Cabeceras de seguridad HTTP (CSP, Anti-Clickjacking, HSTS, MIME Sniffing)
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self' https://generativelanguage.googleapis.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';
  if (isHttps) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

const port = process.env.PORT || 3000;
const host = process.env.HOST || '0.0.0.0';

// Almacén persistente (PostgreSQL cuando DATABASE_URL está configurada en Render)
const backendStore = createInitialBackendStore();
const persistence = createStorePersistence();

// Montar la API REST en /api (incluye GET /api/health, GET /api/bootstrap y manejador JSON 404 para /api/*)
const apiApp = createApiApp(backendStore, { persistence });
app.use(apiApp);

// Servir estáticos generados por Vite (SPA React) con caché optimizada
app.use(
  '/assets',
  express.static(path.join(distPath, 'assets'), {
    maxAge: '1y',
    immutable: true,
  })
);
app.use(
  express.static(distPath, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

// Redirección SPA hacia index.html para rutas frontend
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  if (!fs.existsSync(indexHtmlPath)) {
    res.status(503).send('Build de frontend no encontrado. Ejecute "npm run build" primero.');
    return;
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(indexHtmlPath);
});

// Inicio del servidor HTTP tras hidratar el estado desde PostgreSQL (con cierre elegante en Render)
let server: ReturnType<typeof app.listen> | undefined;

async function startServer() {
  try {
    await persistence.hydrate(backendStore);
  } catch (err) {
    console.error(
      '[SERVER] Advertencia: no se pudo hidratar la base de datos al iniciar; continuando con semilla inicial:',
      err
    );
  }

  if (process.env.IISNODE_VERSION) {
    // Cuando corre bajo IIS con iisnode, el puerto lo asigna IIS a través de Named Pipe en process.env.PORT
    server = app.listen(process.env.PORT, () => {
      console.log(
        `[IISNODE] Servidor de producción (${persistence.mode}) ejecutándose en Named Pipe: ${process.env.PORT}`
      );
    });
  } else if (process.env.NODE_ENV !== 'test') {
    server = app.listen(Number(port), host, () => {
      console.log(
        `Servidor de producción (${persistence.mode}) ejecutándose en http://${host}:${port}`
      );
    });
  }
}

void startServer();

const shutdown = (signal: string) => {
  console.log(`[SERVER] Recibida señal ${signal}, cerrando conexiones activas...`);
  const finish = () => {
    void persistence.close().finally(() => {
      process.exit(0);
    });
  };
  if (!server) {
    finish();
    return;
  }
  server.close(() => {
    finish();
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
