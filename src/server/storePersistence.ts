import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import type { BackendStore } from './apiApp';

export type PersistenceMode = 'postgres' | 'file' | 'memory';

export interface StorePersistenceController {
  mode: PersistenceMode;
  hydrate: (store: BackendStore) => Promise<void>;
  persist: (store: BackendStore) => Promise<void>;
  schedulePersist: (store: BackendStore) => void;
  close: () => Promise<void>;
}

const SNAPSHOT_ROW_ID = 'primary';

function copyStoreFields(target: BackendStore, source: Partial<BackendStore>): void {
  if (Array.isArray(source.empleados)) target.empleados = source.empleados;
  if (Array.isArray(source.usuarios)) target.usuarios = source.usuarios;
  if (Array.isArray(source.tiposRecurso)) target.tiposRecurso = source.tiposRecurso;
  if (Array.isArray(source.recursos)) target.recursos = source.recursos;
  if (Array.isArray(source.categorias)) target.categorias = source.categorias;
  if (Array.isArray(source.prioridades)) target.prioridades = source.prioridades;
  if (Array.isArray(source.solicitudes)) target.solicitudes = source.solicitudes;
  if (Array.isArray(source.evidencias)) target.evidencias = source.evidencias;
  if (Array.isArray(source.asignaciones)) target.asignaciones = source.asignaciones;
  if (Array.isArray(source.analisisIa)) target.analisisIa = source.analisisIa;
  if (Array.isArray(source.historial)) target.historial = source.historial;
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

    const pool = new Pool({
      connectionString: databaseUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });

    let writeQueue: Promise<void> = Promise.resolve();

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

    const persist = async (store: BackendStore): Promise<void> => {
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
            console.log(`[Persistence:File] Estado restaurado desde ${resolvedPath}.`);
            return;
          } catch (err) {
            console.error('[Persistence:File] Error al leer snapshot; usando semilla inicial:', err);
          }
        }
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
    async close() {
      // no-op
    },
  };
}
