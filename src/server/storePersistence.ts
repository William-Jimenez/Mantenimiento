import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import type { BackendStore } from './apiApp';

export type PersistenceMode = 'postgres' | 'file' | 'memory';

export interface PersistenceHealthStatus {
  ok: boolean;
  mode: PersistenceMode;
  latencyMs?: number;
  detail?: string;
}

export interface StorePersistenceController {
  mode: PersistenceMode;
  hydrate: (store: BackendStore) => Promise<void>;
  persist: (store: BackendStore) => Promise<void>;
  schedulePersist: (store: BackendStore) => void;
  checkHealth: () => Promise<PersistenceHealthStatus>;
  close: () => Promise<void>;
}

const SNAPSHOT_ROW_ID = 'primary';

function mergeWithSeed<T extends { id: number }>(
  persisted: T[] | undefined,
  seed: T[],
  uniqueKey?: (item: T) => string
): T[] {
  if (!Array.isArray(persisted)) return seed;
  const seenIds = new Set(persisted.map((i) => i.id));
  const seenKeys = uniqueKey ? new Set(persisted.map((i) => uniqueKey(i).toLowerCase())) : null;
  const additions: T[] = [];
  for (const item of seed) {
    if (seenIds.has(item.id)) continue;
    if (seenKeys && seenKeys.has(uniqueKey!(item).toLowerCase())) continue;
    additions.push(item);
  }
  return additions.length > 0 ? [...persisted, ...additions] : persisted;
}

function copyStoreFields(target: BackendStore, source: Partial<BackendStore>): void {
  target.empleados = mergeWithSeed(source.empleados, target.empleados, (e) => e.correo);
  target.usuarios = mergeWithSeed(source.usuarios, target.usuarios, (u) => String(u.empleadoId));
  if (Array.isArray(source.tiposRecurso)) target.tiposRecurso = source.tiposRecurso;
  target.recursos = mergeWithSeed(source.recursos, target.recursos, (r) => r.codigo);
  if (Array.isArray(source.categorias)) target.categorias = source.categorias;
  if (Array.isArray(source.prioridades)) target.prioridades = source.prioridades;
  target.solicitudes = mergeWithSeed(source.solicitudes, target.solicitudes, (s) => s.codigo);
  if (Array.isArray(source.evidencias)) target.evidencias = source.evidencias;
  target.asignaciones = mergeWithSeed(source.asignaciones, target.asignaciones);
  target.analisisIa = mergeWithSeed(source.analisisIa, target.analisisIa);
  target.historial = mergeWithSeed(source.historial, target.historial);
}

function serializeStore(store: BackendStore): BackendStore {
  return {
    empleados: store.empleados,
    usuarios: store.usuarios,
    tiposRecurso: store.tiposRecurso,
    recursos: store.recursos,
    categorias: store.categorias,
    prioridades: store.prioridades,
    solicitudes: store.solicitudes,
    evidencias: store.evidencias,
    asignaciones: store.asignaciones,
    analisisIa: store.analisisIa,
    historial: store.historial,
  };
}

export function createStorePersistence(options?: {
  databaseUrl?: string;
  filePath?: string;
}): StorePersistenceController {
  const databaseUrl = (options?.databaseUrl ?? process.env.DATABASE_URL ?? '').trim();
  const explicitFilePath = (options?.filePath ?? process.env.PERSIST_FILE_PATH ?? '').trim();

  // 1. Modo PostgreSQL (Render Managed PostgreSQL o cualquier instancia PostgreSQL con DATABASE_URL)
  if (databaseUrl) {
    const useSsl =
      process.env.NODE_ENV === 'production' ||
      databaseUrl.includes('render.com') ||
      databaseUrl.includes('sslmode=require');

    const sslRejectEnv = (process.env.PG_SSL_REJECT_UNAUTHORIZED ?? '').trim().toLowerCase();
    const sslCa = (process.env.PG_SSL_CA ?? '').trim();
    const rejectUnauthorized =
      sslRejectEnv === 'true'
        ? true
        : sslRejectEnv === 'false'
        ? false
        : sslCa
        ? true
        : !databaseUrl.includes('render.com');

    if (useSsl && !rejectUnauthorized) {
      console.warn(
        '[Persistence:PostgreSQL] TLS con rejectUnauthorized=false. Configure PG_SSL_REJECT_UNAUTHORIZED=true y PG_SSL_CA si usa certificado privado verificable.'
      );
    }

    const pool = new Pool({
      connectionString: databaseUrl,
      ssl: useSsl
        ? {
            rejectUnauthorized,
            ...(sslCa ? { ca: sslCa } : {}),
          }
        : undefined,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });

    let writeQueue: Promise<void> = Promise.resolve();
    let hydrationOk = false;

    const ensureTable = async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS app_state_snapshot (
          id TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
    };

    const persist = async (store: BackendStore): Promise<void> => {
      if (!hydrationOk) {
        console.warn(
          '[Persistence:PostgreSQL] Escritura bloqueada: la hidratación inicial no completó con éxito (se protege el snapshot existente).'
        );
        return;
      }
      const payload = JSON.stringify(serializeStore(store));
      await pool.query(
        `
          INSERT INTO app_state_snapshot (id, payload, updated_at)
          VALUES ($1, $2::jsonb, NOW())
          ON CONFLICT (id)
          DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
        `,
        [SNAPSHOT_ROW_ID, payload]
      );
    };

    return {
      mode: 'postgres',
      async hydrate(store: BackendStore) {
        await ensureTable();
        const res = await pool.query<{ payload: Partial<BackendStore> }>(
          'SELECT payload FROM app_state_snapshot WHERE id = $1',
          [SNAPSHOT_ROW_ID]
        );
        hydrationOk = true;
        if (res.rows.length > 0 && res.rows[0]?.payload) {
          copyStoreFields(store, res.rows[0].payload);
          console.log(
            `[Persistence:PostgreSQL] Estado restaurado (${store.usuarios.length} usuarios, ${store.empleados.length} empleados, ${store.solicitudes.length} solicitudes).`
          );
        } else {
          await persist(store);
          console.log('[Persistence:PostgreSQL] Snapshot inicial guardado en PostgreSQL.');
        }
      },
      persist,
      schedulePersist(store: BackendStore) {
        writeQueue = writeQueue
          .then(() => persist(store))
          .catch((err) => {
            console.error('[Persistence:PostgreSQL] Error al guardar snapshot:', err);
          });
      },
      async checkHealth() {
        const startedAt = Date.now();
        try {
          await pool.query('SELECT 1');
          return { ok: true, mode: 'postgres', latencyMs: Date.now() - startedAt };
        } catch (err) {
          return {
            ok: false,
            mode: 'postgres',
            latencyMs: Date.now() - startedAt,
            detail: err instanceof Error ? err.message : 'PostgreSQL health check failed',
          };
        }
      },
      async close() {
        await writeQueue;
        await pool.end();
      },
    };
  }

  // 2. Modo archivo JSON local (cuando se configura PERSIST_FILE_PATH)
  if (explicitFilePath) {
    const resolvedPath = path.resolve(process.cwd(), explicitFilePath);
    let writeQueue: Promise<void> = Promise.resolve();
    let hydrationOk = false;

    const persist = async (store: BackendStore): Promise<void> => {
      if (!hydrationOk) {
        console.warn(
          `[Persistence:File] Escritura bloqueada sobre ${resolvedPath}: la hidratación inicial falló (se evita sobrescribir el archivo existente).`
        );
        return;
      }
      const dir = path.dirname(resolvedPath);
      fs.mkdirSync(dir, { recursive: true });
      const tmpPath = `${resolvedPath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(serializeStore(store), null, 2), 'utf-8');
      fs.renameSync(tmpPath, resolvedPath);
    };

    return {
      mode: 'file',
      async hydrate(store: BackendStore) {
        if (fs.existsSync(resolvedPath)) {
          try {
            const raw = fs.readFileSync(resolvedPath, 'utf-8');
            const parsed = JSON.parse(raw) as Partial<BackendStore>;
            copyStoreFields(store, parsed);
            hydrationOk = true;
            console.log(`[Persistence:File] Estado restaurado desde ${resolvedPath}.`);
            return;
          } catch (err) {
            console.error(
              '[Persistence:File] Error al leer snapshot existente; se bloquean sobrescrituras para evitar pérdida de datos:',
              err
            );
            return;
          }
        }
        hydrationOk = true;
        await persist(store);
      },
      persist,
      schedulePersist(store: BackendStore) {
        writeQueue = writeQueue
          .then(() => persist(store))
          .catch((err) => {
            console.error('[Persistence:File] Error al guardar snapshot:', err);
          });
      },
      async checkHealth() {
        const startedAt = Date.now();
        try {
          const dir = path.dirname(resolvedPath);
          fs.accessSync(fs.existsSync(resolvedPath) ? resolvedPath : dir, fs.constants.R_OK | fs.constants.W_OK);
          return { ok: true, mode: 'file', latencyMs: Date.now() - startedAt };
        } catch (err) {
          return {
            ok: false,
            mode: 'file',
            latencyMs: Date.now() - startedAt,
            detail: err instanceof Error ? err.message : 'File persistence check failed',
          };
        }
      },
      async close() {
        await writeQueue;
      },
    };
  }

  // 3. Modo memoria (pruebas automatizadas o desarrollo local sin BD)
  return {
    mode: 'memory',
    async hydrate() {
      // no-op
    },
    async persist() {
      // no-op
    },
    schedulePersist() {
      // no-op
    },
    async checkHealth() {
      return { ok: true, mode: 'memory', latencyMs: 0 };
    },
    async close() {
      // no-op
    },
  };
}
