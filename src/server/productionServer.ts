import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createApiApp } from './apiApp';

dotenv.config();

// Compatibilidad cruzada CJS / ESM para calcular el directorio base de dist
const rootDir = process.cwd();
const distPath = path.resolve(rootDir, 'dist');
const indexHtmlPath = path.join(distPath, 'index.html');

const app = express();
app.set('trust proxy', 1);

const port = process.env.PORT || 3000;
const host = process.env.HOST || '0.0.0.0';

// Endpoint de salud para Render / balanceadores de carga / IIS
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'plataforma-mantenimiento',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// Montar la API REST en /api
const apiApp = createApiApp();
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

// Inicio del servidor HTTP con cierre elegante (SIGTERM en Render)
let server: ReturnType<typeof app.listen> | undefined;

if (process.env.IISNODE_VERSION) {
  // Cuando corre bajo IIS con iisnode, el puerto lo asigna IIS a través de Named Pipe en process.env.PORT
  server = app.listen(process.env.PORT, () => {
    console.log(`[IISNODE] Servidor de producción ejecutándose en Named Pipe: ${process.env.PORT}`);
  });
} else if (process.env.NODE_ENV !== 'test') {
  server = app.listen(Number(port), host, () => {
    console.log(`Servidor de producción ejecutándose en http://${host}:${port}`);
  });
}

const shutdown = (signal: string) => {
  console.log(`[SERVER] Recibida señal ${signal}, cerrando conexiones activas...`);
  if (!server) {
    process.exit(0);
  }
  server.close(() => {
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
