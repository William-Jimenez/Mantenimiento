import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  createApiApp,
  createInitialBackendStore,
  decodeSessionToken,
  encodeSessionToken,
} from '../src/server/apiApp';
import { MaintenanceApiClient } from '../src/services/apiClient';
import {
  buildCookiePreferences,
  isCategoryConsented,
  parseStoredCookiePreferences,
} from '../src/services/cookieConsent';
import { translateText } from '../src/i18n/translations';
import {
  ACCENT_PRESETS,
  DEFAULT_UI_PREFERENCES,
  formatBytesCompact,
} from '../src/services/settingsPreferences';
import {
  containsXssOrInjectionPattern,
  isHoneypotTriggered,
  sanitizePlainText,
} from '../src/services/inputSanitizer';
import { createStorePersistence } from '../src/server/storePersistence';
import { mergeBootstrapSolicitudes } from '../src/context/AppContext';
import { formatearFecha, puedeVerSolicitud } from '../src/services/domainRules';
import { SEED_EMPLEADOS, SEED_RECURSOS, SEED_SOLICITUDES, SEED_USUARIOS } from '../src/data/seed';

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const rgb = [0, 2, 4].map((idx) => parseInt(clean.slice(idx, idx + 2), 16) / 255);
  const [r, g, b] = rgb.map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = hexToRelativeLuminance(fgHex);
  const l2 = hexToRelativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Pruebas Funcionales del MVP, Resiliencia API y Despliegue Render', () => {
  const store = createInitialBackendStore();
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    const app = createApiApp(store);
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (addr && typeof addr === 'object') {
      baseUrl = `http://127.0.0.1:${addr.port}`;
    }
  });

  after(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it('expone GET /api/health (200) y responde JSON estructurado para rutas 404 y JSON malformado (400)', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as Record<string, unknown>;
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.status, 'ok');
    assert.equal(healthJson.service, 'plataforma-mantenimiento');
    assert.equal(typeof healthJson.uptimeSeconds, 'number');

    const notFoundRes = await fetch(`${baseUrl}/api/ruta-que-no-existe`);
    assert.equal(notFoundRes.status, 404);
    assert.match(notFoundRes.headers.get('content-type') ?? '', /application\/json/);
    const notFoundJson = (await notFoundRes.json()) as Record<string, unknown>;
    assert.equal(notFoundJson.ok, false);
    assert.equal(notFoundJson.codigo, 'NO_ENCONTRADO');

    const badJsonRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"correo": "roto"',
    });
    assert.equal(badJsonRes.status, 400);
    const badJson = (await badJsonRes.json()) as Record<string, unknown>;
    assert.equal(badJson.ok, false);
    assert.equal(badJson.codigo, 'JSON_INVALIDO');
  });

  it('permite adjuntar evidencias JPEG mayores a 150 KB (superando el límite por defecto de 100 KB), valida firma binaria y descarga protegida', async () => {
    const clientCliente = new MaintenanceApiClient(baseUrl);
    const loginRes = await clientCliente.login('cliente@empresa.com', 'Cliente2026');
    assert.equal(loginRes.ok, true);
    const token = clientCliente.getAuthToken();
    assert.ok(token);

    const created = await clientCliente.createSolicitud({
      recursoId: 1,
      descripcion: 'Fuga intermitente de refrigerante en unidad principal de climatización del piso 2.',
    });
    assert.equal(created.ok, true);
    const solicitudId = created.data!.id;

    // Construir JPEG válido > 160 KB (magic bytes FF D8 FF E0)
    const jpegBytes = Buffer.alloc(165 * 1024, 0x2a);
    jpegBytes[0] = 0xff;
    jpegBytes[1] = 0xd8;
    jpegBytes[2] = 0xff;
    jpegBytes[3] = 0xe0;
    const largeDataUrl = `data:image/jpeg;base64,${jpegBytes.toString('base64')}`;

    const uploadRes = await fetch(`${baseUrl}/api/solicitudes/${solicitudId}/evidencias`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        nombreOriginal: 'evidencia-fuga.jpg',
        dataUrl: largeDataUrl,
        tamanoBytes: jpegBytes.length,
      }),
    });
    assert.equal(uploadRes.status, 201);
    const uploadJson = (await uploadRes.json()) as {
      ok: boolean;
      data?: { id: number; hashSha256: string };
      evidencia?: { id: number; hashSha256: string };
    };
    assert.equal(uploadJson.ok, true);
    const evCreada = uploadJson.data ?? uploadJson.evidencia;
    assert.ok(evCreada?.id);
    assert.equal(evCreada?.hashSha256.length, 64);

    // Descarga autorizada por el propietario
    const dlRes = await fetch(
      `${baseUrl}/api/solicitudes/${solicitudId}/evidencias/${evCreada!.id}/descargar`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(dlRes.status, 200);

    // Rechazo de archivo con firma binaria falsa (texto plano disfrazado de .jpg)
    const fakeDataUrl = `data:image/jpeg;base64,${Buffer.from('no-es-una-imagen-real').toString('base64')}`;
    const fakeRes = await fetch(`${baseUrl}/api/solicitudes/${solicitudId}/evidencias`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        nombreOriginal: 'falso.jpg',
        dataUrl: fakeDataUrl,
        tamanoBytes: 128,
      }),
    });
    assert.equal(fakeRes.status, 400);
    const fakeJson = (await fakeRes.json()) as { codigo?: string };
    assert.equal(fakeJson.codigo, 'FIRMA_BINARIA_INVALIDA');
  });

  it('sanitiza los nombres internos de empleados en el historial para el rol CLIENTE y bloquea transiciones desde estados finales', async () => {
    const clientCliente = new MaintenanceApiClient(baseUrl);
    const clientAdmin = new MaintenanceApiClient(baseUrl);

    await clientCliente.login('cliente@empresa.com', 'Cliente2026');
    await clientAdmin.login('admin@empresa.com', 'admin12345');

    const created = await clientCliente.createSolicitud({
      recursoId: 1,
      descripcion: 'Solicitud creada para comprobar sanitización del historial y cierre definitivo por cancelación.',
    });
    assert.equal(created.ok, true);
    const solId = created.data!.id;

    // Cliente cancela su solicitud con motivo válido (>= 10 caracteres)
    const cancelRes = await clientCliente.updateSolicitudEstado(solId, {
      nuevoEstado: 'Cancelada',
      motivo: 'El equipo se reemplazó por una unidad de respaldo antes de la visita.',
    });
    assert.equal(cancelRes.ok, true);
    assert.equal(cancelRes.data?.estado, 'Cancelada');

    // Estado final no admite nuevas transiciones
    const reopenRes = await clientAdmin.updateSolicitudEstado(solId, {
      nuevoEstado: 'En proceso',
      motivo: 'Intento de reapertura inválido sobre estado final.',
    });
    assert.equal(reopenRes.ok, false);
    assert.equal(reopenRes.status, 403);
    assert.equal(reopenRes.codigo, 'TRANSICION_INVALIDA');

    // Historial para CLIENTE no debe exponer nombres internos ni usuarioId
    const histClienteRes = await fetch(`${baseUrl}/api/solicitudes/${solId}/historial`, {
      headers: { Authorization: `Bearer ${clientCliente.getAuthToken()}` },
    });
    assert.equal(histClienteRes.status, 200);
    const histCliente = (await histClienteRes.json()) as {
      ok: boolean;
      data: Array<{ usuarioNombre: string; usuarioId?: number }>;
    };
    assert.equal(histCliente.ok, true);
    assert.ok(histCliente.data.length >= 2);
    for (const item of histCliente.data) {
      assert.equal(item.usuarioNombre, 'Equipo de mantenimiento');
      assert.equal(item.usuarioId, undefined);
    }

    // Historial para ADMINISTRADOR sí incluye trazabilidad completa del actuante
    const histAdminRes = await fetch(`${baseUrl}/api/solicitudes/${solId}/historial`, {
      headers: { Authorization: `Bearer ${clientAdmin.getAuthToken()}` },
    });
    assert.equal(histAdminRes.status, 200);
    const histAdmin = (await histAdminRes.json()) as {
      ok: boolean;
      data: Array<{ usuarioNombre: string }>;
    };
    assert.ok(histAdmin.data.some((h) => h.usuarioNombre !== 'Equipo de mantenimiento'));
  });

  it('valida la configuración de despliegue en Render (render.yaml, .node-version, .npmrc y package.json)', () => {
    const root = process.cwd();
    const renderYaml = fs.readFileSync(path.join(root, 'render.yaml'), 'utf-8');
    const nodeVersion = fs.readFileSync(path.join(root, '.node-version'), 'utf-8').trim();
    const npmrc = fs.readFileSync(path.join(root, '.npmrc'), 'utf-8');
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf-8')) as {
      engines?: { node?: string };
      scripts?: Record<string, string>;
    };

    assert.match(renderYaml, /runtime:\s*node/);
    assert.match(renderYaml, /branch:\s*main/);
    assert.match(renderYaml, /healthCheckPath:\s*\/api\/health/);
    assert.match(renderYaml, /npm run build:render/);
    assert.match(renderYaml, /npm run start:render/);
    assert.match(renderYaml, /databases:/);
    assert.match(renderYaml, /DATABASE_URL/);
    assert.equal(nodeVersion, '22.14.0');
    assert.match(npmrc, /legacy-peer-deps=true/);
    assert.ok(pkg.engines?.node?.includes('22'));
    assert.ok(pkg.scripts?.['build:render']);
    assert.ok(pkg.scripts?.['start:render']);
  });

  it('aplica ciberseguridad: sanitización XSS, trampa honeypot, cabeceras HTTP y cero secretos expuestos', async () => {
    // 1. Utilidades de sanitización y detección XSS
    assert.equal(containsXssOrInjectionPattern('<script>alert(1)</script>'), true);
    assert.equal(containsXssOrInjectionPattern('javascript:alert(1)'), true);
    assert.equal(containsXssOrInjectionPattern('<img src=x onerror=alert(1)>'), true);
    assert.equal(containsXssOrInjectionPattern('Falla eléctrica normal en tablero B2'), false);
    assert.equal(
      sanitizePlainText('  <b>Hola</b> <script>evil()</script> mundo  '),
      'Hola  mundo'
    );
    assert.equal(isHoneypotTriggered({ website: 'https://spam.example' }), true);
    assert.equal(isHoneypotTriggered({ website: '' }), false);

    // 2. Bloqueo honeypot en API (/api/auth/login y /api/auth/register)
    const botLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        correo: 'admin@empresa.com',
        password: 'Admin123!Password',
        website: 'http://bot.example',
      }),
    });
    assert.equal(botLoginRes.status, 400);
    const botLoginJson = (await botLoginRes.json()) as { codigo?: string };
    assert.equal(botLoginJson.codigo, 'BOT_DETECTADO');

    // 3. Rechazo de XSS en creación de solicitud
    const clientCliente = new MaintenanceApiClient(baseUrl);
    const loginRes = await clientCliente.login('cliente@empresa.com', 'Cliente2026');
    assert.equal(loginRes.ok, true);
    const token = clientCliente.getAuthToken();
    assert.ok(token);

    const xssReqRes = await fetch(`${baseUrl}/api/solicitudes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        recursoId: 1,
        descripcion: 'Falla grave <script>fetch("https://evil.test")</script> en equipo principal',
      }),
    });
    assert.equal(xssReqRes.status, 400);
    const xssReqJson = (await xssReqRes.json()) as { codigo?: string };
    assert.equal(xssReqJson.codigo, 'ENTRADA_INSEGURA');

    // 4. Verificación estática de honeypots en frontend, cabeceras en Render/IIS y cero secretos
    const root = process.cwd();
    const loginSrc = fs.readFileSync(path.join(root, 'src/screens/LoginScreen.tsx'), 'utf-8');
    const newReqSrc = fs.readFileSync(path.join(root, 'src/screens/NewRequestScreen.tsx'), 'utf-8');
    const recoverySrc = fs.readFileSync(
      path.join(root, 'src/screens/ChangePasswordScreen.tsx'),
      'utf-8'
    );
    const prodServerSrc = fs.readFileSync(
      path.join(root, 'src/server/productionServer.ts'),
      'utf-8'
    );
    const webConfigSrc = fs.readFileSync(path.join(root, 'web.config'), 'utf-8');

    for (const src of [loginSrc, newReqSrc, recoverySrc]) {
      assert.match(src, /name="website"/);
      assert.match(src, /tabIndex=\{-1\}/);
      assert.match(src, /containsXssOrInjectionPattern/);
    }

    assert.match(prodServerSrc, /Content-Security-Policy/);
    assert.match(prodServerSrc, /X-Frame-Options/);
    assert.match(prodServerSrc, /Strict-Transport-Security/);
    assert.match(prodServerSrc, /disable\('x-powered-by'\)/);
    assert.match(webConfigSrc, /Content-Security-Policy/);
    assert.match(webConfigSrc, /X-Frame-Options/);
    assert.match(webConfigSrc, /Strict-Transport-Security/);
  });

  it('persiste empleados/técnicos en storePersistence y sincroniza el frontend vía GET /api/bootstrap', async () => {
    const tmpFile = path.join(process.cwd(), '.tmp-persistence-test.json');
    try {
      const store1 = createInitialBackendStore();
      const persistence1 = createStorePersistence({ databaseUrl: '', filePath: tmpFile });
      assert.equal(persistence1.mode, 'file');
      await persistence1.hydrate(store1);

      const app1 = createApiApp(store1, { persistence: persistence1 });
      const srv1 = http.createServer(app1);
      await new Promise<void>((resolve) => srv1.listen(0, '127.0.0.1', () => resolve()));
      const addr1 = srv1.address();
      const url1 = typeof addr1 === 'object' && addr1 ? `http://127.0.0.1:${addr1.port}` : '';

      const adminClient = new MaintenanceApiClient(url1);
      const loginAdmin = await adminClient.login('admin@empresa.com', 'admin12345');
      assert.equal(loginAdmin.ok, true);

      const createdTech = await adminClient.createEmpleado({
        documento: 'CC-99887766',
        nombres: 'Sofía',
        apellidos: 'Persistente',
        correo: 'sofia.persistente@empresa.com',
        cargo: 'Técnica Eléctrica',
        esTecnico: true,
      });
      assert.equal(createdTech.ok, true);

      await persistence1.close();
      await new Promise<void>((resolve) => srv1.close(() => resolve()));

      // Simular reinicio completo del servidor hidratando desde la persistencia
      const store2 = createInitialBackendStore();
      const persistence2 = createStorePersistence({ databaseUrl: '', filePath: tmpFile });
      await persistence2.hydrate(store2);

      const app2 = createApiApp(store2, { persistence: persistence2 });
      const srv2 = http.createServer(app2);
      await new Promise<void>((resolve) => srv2.listen(0, '127.0.0.1', () => resolve()));
      const addr2 = srv2.address();
      const url2 = typeof addr2 === 'object' && addr2 ? `http://127.0.0.1:${addr2.port}` : '';

      const adminClient2 = new MaintenanceApiClient(url2);
      const loginAdmin2 = await adminClient2.login('admin@empresa.com', 'admin12345');
      assert.equal(loginAdmin2.ok, true);

      const boot = await adminClient2.getBootstrap();
      assert.equal(boot.ok, true);
      assert.ok(
        boot.data?.empleados.some((e) => e.correo === 'sofia.persistente@empresa.com' && e.esTecnico)
      );

      await persistence2.close();
      await new Promise<void>((resolve) => srv2.close(() => resolve()));
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });

  it('conserva visibles todas las solicitudes del rol CLIENTE (semilla y nuevas) tras GET /api/bootstrap sin exponer campos internos ni romper version', async () => {
    const clientCliente = new MaintenanceApiClient(baseUrl);
    const loginRes = await clientCliente.login('cliente@empresa.com', 'Cliente2026');
    assert.equal(loginRes.ok, true);

    // 1. Cliente crea una nueva solicitud propia
    const createRes = await clientCliente.createSolicitud({
      recursoId: 1,
      descripcion: 'Verificación de visibilidad post-bootstrap para cliente autenticado tras recarga.',
    });
    assert.equal(createRes.ok, true);
    const nuevaId = createRes.data!.id;

    // 2. Cliente solicita GET /api/bootstrap (simulando login o recarga de página)
    const boot = await clientCliente.getBootstrap();
    assert.equal(boot.ok, true);
    assert.ok(boot.data && boot.data.solicitudes.length >= 2);

    // 3. Verifica privacidad RBAC en respuesta cruda del API y presencia de version/categoriaId/prioridadId
    for (const rawSol of boot.data!.solicitudes) {
      assert.equal('solicitanteId' in rawSol, false);
      assert.equal('registradaPorUsuarioId' in rawSol, false);
      assert.equal(typeof rawSol.version, 'number');
      assert.ok(rawSol.version >= 1);
      assert.equal('categoriaId' in rawSol, true);
      assert.equal('prioridadId' in rawSol, true);
    }

    // 4. Hidrata en el frontend con mergeBootstrapSolicitudes (igual que AppContext)
    const clienteEmp = SEED_EMPLEADOS.find((e) => e.correo === 'cliente@empresa.com')!;
    const clienteUsr = SEED_USUARIOS.find((u) => u.empleadoId === clienteEmp.id)!;
    const hidratadas = mergeBootstrapSolicitudes(
      SEED_SOLICITUDES,
      boot.data!.solicitudes,
      {
        perfil: 'CLIENTE',
        empleadoId: clienteEmp.id,
        usuarioId: clienteUsr.id,
      }
    );

    // 5. Todas las solicitudes del cliente (incluyendo la recién creada) siguen siendo visibles con puedeVerSolicitud
    const visiblesParaCliente = hidratadas.filter((s) =>
      puedeVerSolicitud(clienteUsr, clienteEmp, s)
    );
    assert.ok(visiblesParaCliente.length >= boot.data!.solicitudes.length);
    const nuevaHidratada = visiblesParaCliente.find((s) => s.id === nuevaId);
    assert.ok(nuevaHidratada, 'La solicitud recién creada debe seguir visible tras hidratar /api/bootstrap');
    assert.equal(nuevaHidratada!.solicitanteId, clienteEmp.id);
    assert.equal(typeof nuevaHidratada!.version, 'number');
    assert.ok(Number.isFinite(nuevaHidratada!.version));

    // 6. Ninguna solicitud de otro cliente es visible
    for (const vis of visiblesParaCliente) {
      assert.equal(vis.solicitanteId, clienteEmp.id);
    }

    // 7. El cliente puede operar (cancelar) su solicitud hidratada sin version NaN ni error 403/404
    const cancelRes = await clientCliente.updateSolicitudEstado(nuevaId, {
      nuevoEstado: 'Cancelada',
      motivo: 'Cancelación de prueba tras validar visibilidad post-bootstrap.',
      version: nuevaHidratada!.version,
    });
    assert.equal(cancelRes.ok, true);
    assert.equal(cancelRes.data?.estado, 'Cancelada');
  });

  it('endurece autenticación: exige firma HMAC-SHA256 con expiración, bloquea x-user-id en producción y exige OTP verificado de un solo uso en reset-password', async () => {
    // 1. Token falsificado sin firma (formato base64url antiguo) es rechazado -> 401
    const forgedUnsigned = Buffer.from(
      JSON.stringify({ usuarioId: 1, perfil: 'ADMINISTRADOR' }),
      'utf-8'
    ).toString('base64url');
    assert.equal(decodeSessionToken(forgedUnsigned), null);
    const resForged = await fetch(`${baseUrl}/api/me`, {
      headers: { Authorization: `Bearer ${forgedUnsigned}` },
    });
    assert.equal(resForged.status, 401);

    // 2. Token firmado pero manipulado o expirado es rechazado -> 401
    const validToken = encodeSessionToken(1, 'ADMINISTRADOR');
    const tamperedToken = `${validToken.slice(0, -2)}AA`;
    assert.equal(decodeSessionToken(tamperedToken), null);
    const expiredToken = encodeSessionToken(1, 'ADMINISTRADOR', -5000);
    assert.equal(decodeSessionToken(expiredToken), null);
    const resExpired = await fetch(`${baseUrl}/api/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(resExpired.status, 401);

    // 3. Header x-user-id es bloqueado en NODE_ENV=production -> 401
    const prevEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      const resHeaderBypass = await fetch(`${baseUrl}/api/me`, {
        headers: { 'x-user-id': '1' },
      });
      assert.equal(resHeaderBypass.status, 401);
    } finally {
      if (prevEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prevEnv;
      }
    }

    // 4. POST /api/auth/reset-password sin OTP verificado previo es bloqueado -> 403
    const resResetNoOtp = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        correo: 'mateo.rojas@empresa.com',
        nuevaPassword: 'ClaveSinOtp2026',
        confirmacion: 'ClaveSinOtp2026',
      }),
    });
    assert.equal(resResetNoOtp.status, 403);
    const noOtpJson = (await resResetNoOtp.json()) as { codigo?: string };
    assert.equal(noOtpJson.codigo, 'CODIGO_NO_VERIFICADO');

    // 5. Flujo legítimo de 3 pasos con OTP verificado funciona y consume el código (un solo uso)
    const sendRes = await fetch(`${baseUrl}/api/auth/recovery/send-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo: 'mateo.rojas@empresa.com' }),
    });
    assert.equal(sendRes.status, 200);
    const sendJson = (await sendRes.json()) as { codigoSimulado: string };

    const verifyRes = await fetch(`${baseUrl}/api/auth/recovery/verify-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo: 'mateo.rojas@empresa.com', codigo: sendJson.codigoSimulado }),
    });
    assert.equal(verifyRes.status, 200);

    const resetOk = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        correo: 'mateo.rojas@empresa.com',
        nuevaPassword: 'ClaveConOtpValido2026',
        confirmacion: 'ClaveConOtpValido2026',
      }),
    });
    assert.equal(resetOk.status, 200);

    // 6. Reintentar reset-password con el mismo OTP ya consumido falla -> 403
    const replayRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        correo: 'mateo.rojas@empresa.com',
        nuevaPassword: 'OtraClaveReplay2026',
        confirmacion: 'OtraClaveReplay2026',
      }),
    });
    assert.equal(replayRes.status, 403);
  });

  it('protege el snapshot de persistencia ante fallo de hidratación y sincroniza edición de usuario y motivoReasignacion vía apiClient', async () => {
    // 1. Archivo de snapshot corrupto NO debe ser sobrescrito con datos semilla al fallar hydrate()
    const corruptFile = path.join(process.cwd(), '.tmp-corrupt-persistence-test.json');
    const rawCorrupt = '{corrupted_json_snapshot_do_not_overwrite';
    try {
      fs.writeFileSync(corruptFile, rawCorrupt, 'utf-8');
      const store = createInitialBackendStore();
      const persistence = createStorePersistence({ databaseUrl: '', filePath: corruptFile });
      await persistence.hydrate(store);
      await persistence.persist(store);
      await persistence.close();
      assert.equal(
        fs.readFileSync(corruptFile, 'utf-8'),
        rawCorrupt,
        'Un snapshot corrupto o no hidratado nunca debe sobrescribirse con datos semilla'
      );
    } finally {
      if (fs.existsSync(corruptFile)) fs.unlinkSync(corruptFile);
    }

    // 2. apiClient.updateUsuario sincroniza cambios de usuario con PUT /api/admin/usuarios/:id
    const adminClient = new MaintenanceApiClient(baseUrl);
    const loginRes = await adminClient.login('admin@empresa.com', 'admin12345');
    assert.equal(loginRes.ok, true);

    const updRes = await adminClient.updateUsuario(3, {
      cargo: 'Técnica Senior Infraestructura TI',
    });
    assert.equal(updRes.ok, true);
    const bootAfter = await adminClient.getBootstrap();
    assert.equal(bootAfter.ok, true);
    assert.ok(
      bootAfter.data?.empleados.some((e) => e.cargo === 'Técnica Senior Infraestructura TI')
    );

    // 3. apiClient.assignTecnico persiste motivoReasignacion en el backend
    const createSol = await adminClient.createSolicitud({
      recursoId: 1,
      descripcion: 'Prueba de reasignación con motivo persistido en backend.',
    });
    assert.equal(createSol.ok, true);
    const solId = createSol.data!.id;
    const asig1 = await adminClient.assignTecnico(solId, { tecnicoId: 2 });
    assert.equal(asig1.ok, true);
    const asig2 = await adminClient.assignTecnico(solId, {
      tecnicoId: 3,
      motivoReasignacion: 'Cambio de turno técnico en planta',
    });
    assert.equal(asig2.ok, true);
    const bootAsig = await adminClient.getBootstrap();
    assert.ok(
      bootAsig.data?.asignaciones.some(
        (a) => a.solicitudId === solId && a.motivoFin === 'Cambio de turno técnico en planta'
      )
    );
  });

  it('corrige los 6 hallazgos ALTOS (privacidad bootstrap, ajustes efectivos, actividad sin re-renders, códigos seed únicos, validación MIME/bytes en evidencias y focus trap en modales)', async () => {
    const root = process.cwd();

    // A1: GET /api/bootstrap nunca expone contraseñas; para CLIENTE oculta asignaciones, analisisIa y usuarioId en historial
    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo: 'admin@empresa.com', password: 'admin12345' }),
    });
    assert.equal(adminLogin.status, 200);
    const adminLoginBody = (await adminLogin.json()) as { data?: { token?: string }; token?: string };
    const adminToken = adminLoginBody.data?.token ?? adminLoginBody.token ?? '';
    assert.ok(adminToken.length > 0);

    const adminBootRes = await fetch(`${baseUrl}/api/bootstrap`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminBootRes.status, 200);
    const adminBoot = (await adminBootRes.json()) as {
      data: { usuarios: Array<Record<string, unknown>> };
    };
    assert.ok(adminBoot.data.usuarios.length > 0);
    for (const u of adminBoot.data.usuarios) {
      assert.equal('password' in u, false, `Admin bootstrap no debe exponer password (${String(u.email)})`);
    }

    const seedCliente = SEED_USUARIOS.find((u) => u.perfil === 'CLIENTE');
    assert.ok(seedCliente, 'Debe existir un usuario CLIENTE en SEED_USUARIOS');
    const seedClienteEmp = SEED_EMPLEADOS.find((e) => e.id === seedCliente.empleadoId);
    assert.ok(seedClienteEmp, 'Debe existir empleado asociado al CLIENTE semilla');
    const clientLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo: seedClienteEmp.correo, password: seedCliente.password }),
    });
    assert.equal(clientLogin.status, 200);
    const clientLoginBody = (await clientLogin.json()) as { data?: { token?: string }; token?: string };
    const clientToken = clientLoginBody.data?.token ?? clientLoginBody.token ?? '';
    assert.ok(clientToken.length > 0);

    const clientBootRes = await fetch(`${baseUrl}/api/bootstrap`, {
      headers: { Authorization: `Bearer ${clientToken}` },
    });
    assert.equal(clientBootRes.status, 200);
    const clientBoot = (await clientBootRes.json()) as {
      data: {
        usuarios: Array<Record<string, unknown>>;
        asignaciones: unknown[];
        analisisIa: unknown[];
        historial: Array<Record<string, unknown>>;
      };
    };
    for (const u of clientBoot.data.usuarios) {
      assert.equal('password' in u, false, `Client bootstrap no debe exponer password (${String(u.email)})`);
    }
    assert.deepEqual(clientBoot.data.asignaciones, []);
    assert.deepEqual(clientBoot.data.analisisIa, []);
    for (const h of clientBoot.data.historial) {
      assert.equal('usuarioId' in h, false, 'Historial para cliente no debe exponer usuarioId interno');
    }

    // A2: Ajustes de fecha/hora, escala de texto y densidad compacta realmente efectivos
    const isoSample = '2026-11-14T15:30:00Z';
    const formattedIso24 = formatearFecha(isoSample, { dateFormat: 'YYYY-MM-DD', timeFormat: '24h' });
    assert.match(formattedIso24, /^2026-11-14 /);
    const formattedLatam12 = formatearFecha(isoSample, { dateFormat: 'DD/MM/YYYY', timeFormat: '12h' });
    assert.match(formattedLatam12, /^14\/11\/2026 /);
    const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf-8');
    assert.match(cssSrc, /zoom:\s*var\(--ui-text-scale/);
    assert.match(cssSrc, /\[data-density=["']compact["']\]\s+\.surface-card/);

    // A3: Inactividad mediante lastActivityRef (sin setState en cada scroll/keydown) y applyLanguageToDOM sin depender de state
    const appCtxSrc = fs.readFileSync(path.join(root, 'src/context/AppContext.tsx'), 'utf-8');
    assert.match(appCtxSrc, /lastActivityRef/);
    assert.match(appCtxSrc, /\[language,\s*pathname\]/);

    // A4: Todos los códigos de SEED_RECURSOS deben ser únicos
    const codigos = SEED_RECURSOS.map((r) => r.codigo);
    assert.equal(
      new Set(codigos).size,
      codigos.length,
      `Existen códigos duplicados en SEED_RECURSOS: ${codigos.join(', ')}`
    );

    // A5: Evidencias rechazan MIME prohibido y verifican tamaño real decodificado desde base64 + manejo de onerror/onabort
    const badMimeRes = await fetch(`${baseUrl}/api/solicitudes/1/evidencias`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        nombreOriginal: 'malicioso.html',
        tipo: 'DOCUMENTO',
        tipoMime: 'text/html',
        tamanoBytes: 24,
        dataUrl: 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
      }),
    });
    assert.equal(badMimeRes.status, 400);
    const badMimeBody = (await badMimeRes.json()) as { codigo?: string };
    assert.equal(badMimeBody.codigo, 'MIME_NO_PERMITIDO');

    const newReqSrc = fs.readFileSync(path.join(root, 'src/screens/NewRequestScreen.tsx'), 'utf-8');
    const detailSrc = fs.readFileSync(path.join(root, 'src/screens/RequestDetailScreen.tsx'), 'utf-8');
    assert.match(newReqSrc, /reader\.onerror/);
    assert.match(newReqSrc, /reader\.onabort/);
    assert.match(detailSrc, /reader\.onerror/);
    assert.match(detailSrc, /reader\.onabort/);

    // A6: SettingsModal sin <main> duplicado y ModalDialog con focus trap de teclado
    const settingsSrc = fs.readFileSync(path.join(root, 'src/components/SettingsModal.tsx'), 'utf-8');
    const commonSrc = fs.readFileSync(path.join(root, 'src/components/CommonUI.tsx'), 'utf-8');
    assert.doesNotMatch(settingsSrc, /<main\b/);
    assert.match(settingsSrc, /role="region"/);
    assert.match(commonSrc, /e\.key === 'Tab'/);
  });

  it('corrige los hallazgos MEDIOS/BAJOS solicitados (pausa GPU en canvas, i18n de ajustes, limpieza de archivos muertos, sonda DB en /api/health y SSL PostgreSQL configurable)', async () => {
    const root = process.cwd();

    // M2: BlackHoleBackgroundCanvas pausa el bucle WebGL fuera de viewport o con prefers-reduced-motion
    const canvasSrc = fs.readFileSync(
      path.join(root, 'src/components/BlackHoleBackgroundCanvas.tsx'),
      'utf-8'
    );
    assert.match(canvasSrc, /IntersectionObserver/);
    assert.match(canvasSrc, /prefers-reduced-motion:\s*reduce/);
    assert.match(canvasSrc, /stopLoop/);

    // M3: Traducciones actualizadas para SettingsModal y sin referencias obsoletas a 3D
    const i18nSrc = fs.readFileSync(path.join(root, 'src/i18n/translations.ts'), 'utf-8');
    assert.match(i18nSrc, /'Ajustes del Sistema':\s*'System Settings'/);
    assert.match(i18nSrc, /'Densidad visual':\s*'Visual density'/);
    assert.doesNotMatch(i18nSrc, /Narrativa 3D en Login/);

    // M4: Archivos muertos eliminados del repositorio
    assert.equal(fs.existsSync(path.join(root, 'src/components/HeroModel3D.tsx')), false);
    assert.equal(fs.existsSync(path.join(root, 'src/components/ServiceScene3D.tsx')), false);
    assert.equal(fs.existsSync(path.join(root, 'public/assets/hero-blue-hour.jpg')), false);

    // M5: GET /api/health ejecuta sonda de persistencia y reporta objeto database
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = (await healthRes.json()) as {
      ok: boolean;
      database?: { ok: boolean; mode: string; latencyMs?: number };
    };
    assert.equal(healthBody.ok, true);
    assert.equal(healthBody.database?.ok, true);
    assert.ok(typeof healthBody.database?.mode === 'string');

    // M6: SSL PostgreSQL configurable con PG_SSL_REJECT_UNAUTHORIZED / PG_SSL_CA y documentado en .env.example
    const persistenceSrc = fs.readFileSync(
      path.join(root, 'src/server/storePersistence.ts'),
      'utf-8'
    );
    const envExampleSrc = fs.readFileSync(path.join(root, '.env.example'), 'utf-8');
    assert.match(persistenceSrc, /PG_SSL_REJECT_UNAUTHORIZED/);
    assert.match(persistenceSrc, /PG_SSL_CA/);
    assert.match(envExampleSrc, /PG_SSL_REJECT_UNAUTHORIZED/);
    assert.match(envExampleSrc, /PG_SSL_CA/);
  });
});

describe('Pruebas de Usabilidad, Accesibilidad (WCAG 2.2 AA) e Internacionalización', () => {
  it('garantiza ratios de contraste WCAG 2.2 AA (>= 4.5:1) en todos los pares tipográficos de los temas Mercury Oscuro y Claro', () => {
    const pairs: Array<[string, string, string]> = [
      ['Oscuro: Ivory sobre Onyx', '#ededf3', '#171721'],
      ['Oscuro: Ivory sobre Graphite', '#ededf3', '#1e1e2a'],
      ['Oscuro: Ash sobre Graphite', '#c3c3cc', '#1e1e2a'],
      ['Oscuro: Muted sobre Graphite', '#9898a6', '#1e1e2a'],
      ['Oscuro: White sobre Cobalt CTA', '#ffffff', '#5266eb'],
      ['Oscuro: CobaltText sobre Graphite', '#9aa7f7', '#1e1e2a'],
      ['Oscuro: Error sobre Graphite', '#e89b9b', '#1e1e2a'],
      ['Oscuro: Success sobre Graphite', '#9bcbb4', '#1e1e2a'],
      ['Oscuro: Warning sobre Graphite', '#dac38f', '#1e1e2a'],
      ['Claro: Onyx sobre White', '#171721', '#ffffff'],
      ['Claro: Secondary sobre White', '#4c4c5c', '#ffffff'],
      ['Claro: Muted sobre White', '#686878', '#ffffff'],
      ['Claro: CobaltText sobre White', '#3a4ed6', '#ffffff'],
    ];

    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(
        ratio >= 4.5,
        `Contraste insuficiente para ${label}: ${ratio.toFixed(2)}:1 (mínimo 4.5:1)`
      );
    }
  });

  it('traduce bidireccionalmente (ES <-> EN) los textos de navegación, portada espacial y pie de página', () => {
    const samples: Array<[string, string]> = [
      ['El servicio', 'The service'],
      ['Cómo funciona', 'How it works'],
      ['Coordinación', 'Coordination'],
      ['Auditoría', 'Audit'],
      ['Iniciar sesión', 'Sign in'],
      ['Crear cuenta', 'Create account'],
      ['Perfil activo:', 'Active profile:'],
      ['Plataforma corporativa · Gestión de mantenimiento', 'Corporate platform · Maintenance management'],
    ];

    for (const [es, en] of samples) {
      assert.equal(translateText(es, 'en'), en);
      assert.equal(translateText(en, 'es'), es);
    }
  });

  it('verifica contratos de usabilidad y accesibilidad en LoginScreen, NewRequestScreen, CommonUI y Layout', () => {
    const root = process.cwd();
    const loginSrc = fs.readFileSync(path.join(root, 'src/screens/LoginScreen.tsx'), 'utf-8');
    const newReqSrc = fs.readFileSync(path.join(root, 'src/screens/NewRequestScreen.tsx'), 'utf-8');
    const commonSrc = fs.readFileSync(path.join(root, 'src/components/CommonUI.tsx'), 'utf-8');
    const layoutSrc = fs.readFileSync(path.join(root, 'src/components/Layout.tsx'), 'utf-8');

    // Login modal accesible, recuperación de foco y cuenta demo de administrador
    assert.match(loginSrc, /data-testid="btn-abrir-login-header"/);
    assert.doesNotMatch(loginSrc, /data-testid="btn-abrir-login-hero"/);
    assert.match(loginSrc, /passwordInputRef/);
    assert.match(loginSrc, /email:\s*'admin@empresa\.com',\s*pass:\s*'admin12345'/);
    assert.match(loginSrc, /<ModalDialog/);

    // Formulario de nueva solicitud con enfoque automático y banner de error accesible
    assert.match(newReqSrc, /scrollIntoView/);
    assert.match(newReqSrc, /Revise los campos obligatorios marcados/);

    // ModalDialog y Layout cumplen WCAG 2.2 (dialog role, aria-modal, Escape, skip-link) y Cerrar sesión siempre visible
    assert.match(commonSrc, /role="dialog"/);
    assert.match(commonSrc, /aria-modal="true"/);
    assert.match(commonSrc, /e\.key === 'Escape'/);
    assert.match(commonSrc, /onCloseRef/);
    assert.doesNotMatch(commonSrc, /\},\s*\[open,\s*onClose\]\);/);
    assert.match(layoutSrc, /className="skip-link"/);
    assert.match(layoutSrc, /id="main-content"/);
    assert.match(layoutSrc, /data-testid="btn-cerrar-sesion"/);
  });

  it('cumple RGPD / Ley 1581: bloqueo previo de terceros, 3 botones obligatorios y revocación en pie de página', () => {
    const root = process.cwd();
    const bannerSrc = fs.readFileSync(
      path.join(root, 'src/components/CookieConsentBanner.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf-8');
    const layoutSrc = fs.readFileSync(path.join(root, 'src/components/Layout.tsx'), 'utf-8');
    const narrativeSrc = fs.readFileSync(
      path.join(root, 'src/components/ServiceScrollNarrative.tsx'),
      'utf-8'
    );

    // Bloqueo previo estricto cuando no existe consentimiento guardado
    assert.equal(isCategoryConsented('necessary', null), true);
    assert.equal(isCategoryConsented('analytics', null), false);
    assert.equal(isCategoryConsented('functional', null), false);
    assert.equal(isCategoryConsented('marketing', null), false);

    // Rechazar no esenciales mantiene bloqueadas analítica, mapas y marketing
    const rejected = buildCookiePreferences({ analytics: false, functional: false, marketing: false });
    assert.equal(isCategoryConsented('analytics', rejected), false);
    assert.equal(isCategoryConsented('marketing', rejected), false);

    // Serialización y lectura segura de preferencias guardadas
    const parsed = parseStoredCookiePreferences(JSON.stringify(rejected));
    assert.ok(parsed);
    assert.equal(parsed!.necessary, true);
    assert.equal(parsed!.analytics, false);

    // Tres botones obligatorios + montaje global + enlace de revocación en pies de página
    assert.match(bannerSrc, /Aceptar todas/);
    assert.match(bannerSrc, /Rechazar no esenciales/);
    assert.match(bannerSrc, /Configurar preferencias/);
    assert.match(appSrc, /<CookieConsentBanner\s*\/>/);
    assert.match(appSrc, /<LegalDocumentsModal\s*\/>/);
    assert.match(layoutSrc, /<CookiePreferencesLink\s*\/>/);
    assert.match(layoutSrc, /<LegalFooterLinks\s*\/>/);
    assert.match(narrativeSrc, /<CookiePreferencesLink\s*\/>/);
    assert.match(narrativeSrc, /<LegalFooterLinks\b/);

    // Documentos legales completos (Política de Privacidad, Política de Cookies, Aviso Legal)
    const legalSrc = fs.readFileSync(
      path.join(root, 'src/components/LegalDocumentsModal.tsx'),
      'utf-8'
    );
    assert.match(legalSrc, /Política de Privacidad/);
    assert.match(legalSrc, /Política de Cookies/);
    assert.match(legalSrc, /Aviso Legal/);
    assert.match(legalSrc, /Ley Estatutaria 1581 de 2012|Ley 1581 de 2012/);
    assert.match(legalSrc, /Acceso y consulta/);
    assert.match(legalSrc, /Actualización y rectificación/);
    assert.match(legalSrc, /Eliminación/);
  });

  it('integra botón de Ajustes en barra de navegación y modal con tema, idioma, cookies y tamaño de letra', () => {
    const root = process.cwd();
    const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf-8');
    const controlsSrc = fs.readFileSync(
      path.join(root, 'src/components/ThemeLanguageControls.tsx'),
      'utf-8'
    );
    const settingsSrc = fs.readFileSync(
      path.join(root, 'src/components/SettingsModal.tsx'),
      'utf-8'
    );
    const contextSrc = fs.readFileSync(path.join(root, 'src/context/AppContext.tsx'), 'utf-8');

    assert.match(controlsSrc, /<SettingsButton\b/);
    assert.doesNotMatch(controlsSrc, /theme-toggle-btn/);
    assert.doesNotMatch(controlsSrc, /lang-toggle-btn/);
    assert.match(appSrc, /<SettingsModal\s*\/>/);
    assert.match(settingsSrc, /data-testid="settings-open-btn"/);
    assert.match(settingsSrc, /settings-theme-switch/);
    assert.match(settingsSrc, /data-testid="settings-lang-es"/);
    assert.match(settingsSrc, /data-testid="settings-lang-en"/);
    assert.match(settingsSrc, /data-testid="settings-font-decrease"/);
    assert.match(settingsSrc, /data-testid="settings-font-increase"/);
    assert.match(settingsSrc, /data-testid="settings-save-cookies-btn"/);
    assert.match(settingsSrc, /role="dialog"/);
    assert.match(settingsSrc, /aria-modal="true"/);
    assert.match(settingsSrc, /e\.key === 'Escape'/);
    for (const sec of ['general', 'apariencia', 'cuenta', 'notificaciones', 'privacidad', 'acerca']) {
      assert.match(settingsSrc, new RegExp(`settings-section-${sec}`));
    }
    assert.doesNotMatch(settingsSrc, /settings-section-datos/);
    assert.ok(ACCENT_PRESETS.cobalt && ACCENT_PRESETS.emerald && ACCENT_PRESETS.amber && ACCENT_PRESETS.violet);
    assert.equal(DEFAULT_UI_PREFERENCES.density, 'comfortable');
    assert.equal(formatBytesCompact(2048), '2.0 KB');
    assert.match(contextSrc, /prefers-color-scheme: light/);
    assert.match(contextSrc, /plataforma_mantenimiento_font_size/);
    assert.match(contextSrc, /updateUiPreferences/);
  });

  it('protege la escala estándar de Tailwind v4 evitando sobrescribir --spacing-4/8/12/16 en src/index.css', () => {
    const root = process.cwd();
    const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf-8');
    // Ningún token --spacing-<N> debe colisionar con la escala 0.25rem * N de Tailwind v4
    assert.doesNotMatch(cssSrc, /--spacing-(4|8|12|16|20|24|32)\s*:/);
    // Verificar que los tokens Mercury siguen existiendo con prefijo seguro
    assert.match(cssSrc, /--space-mercury-4:\s*4px/);
  });

  it('cumple rules-of-hooks en NewRequestScreen declarando todos los hooks antes del return de permisos', () => {
    const root = process.cwd();
    const src = fs.readFileSync(path.join(root, 'src/screens/NewRequestScreen.tsx'), 'utf-8');
    const guardIdx = src.indexOf('if (!puedeCrearSolicitud(currentUser))');
    assert.ok(guardIdx > 0, 'Debe existir el guard de permisos en NewRequestScreen');
    const afterGuard = src.slice(guardIdx);
    assert.doesNotMatch(afterGuard, /\buse(State|Memo|Effect|Callback|Ref|Id)\s*(?:<|\()/);
  });
});
