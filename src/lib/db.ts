import * as SQLite from 'expo-sqlite';

/**
 * Base local del teléfono. Guarda dos cosas:
 *  - cache: respuestas de la API (catálogo de vehículos y plantillas, historial, detalles)
 *    para poder mostrar datos y llenar checklists sin conexión.
 *  - checklists_pendientes: la cola de checklists hechos en el teléfono que todavía no
 *    llegan al servidor.
 */
const VERSION = 2;

let instancia: SQLite.SQLiteDatabase | null = null;
let preparando: Promise<SQLite.SQLiteDatabase> | null = null;

export function obtenerDb(): Promise<SQLite.SQLiteDatabase> {
  if (instancia) return Promise.resolve(instancia);

  preparando ??= (async () => {
    const db = await SQLite.openDatabaseAsync('controlworldms.db');
    await migrar(db);
    instancia = db;
    return db;
  })();

  return preparando;
}

async function migrar(db: SQLite.SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL;');

  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const actual = fila?.user_version ?? 0;

  if (actual >= VERSION) return;

  if (actual < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS cache (
        clave TEXT PRIMARY KEY NOT NULL,
        valor TEXT NOT NULL,
        actualizado_en INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS checklists_pendientes (
        uuid TEXT PRIMARY KEY NOT NULL,
        usuario_id INTEGER NOT NULL,
        vehiculo_id INTEGER NOT NULL,
        patente TEXT NOT NULL,
        vehiculo_desc TEXT NOT NULL DEFAULT '',
        plantilla TEXT NOT NULL,
        carga TEXT NOT NULL,
        resumen TEXT NOT NULL,
        estado TEXT NOT NULL DEFAULT 'pendiente',
        intentos INTEGER NOT NULL DEFAULT 0,
        ultimo_error TEXT,
        realizado_en TEXT NOT NULL,
        registro_id INTEGER,
        url_firma_supervisor TEXT,
        enviado_en TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_pendientes_usuario ON checklists_pendientes (usuario_id, estado);
    `);
  }

  if (actual < 2) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS permisos_pendientes (
        uuid TEXT PRIMARY KEY NOT NULL,
        usuario_id INTEGER NOT NULL,
        solicitud TEXT NOT NULL,
        estado TEXT NOT NULL DEFAULT 'pendiente',
        intentos INTEGER NOT NULL DEFAULT 0,
        ultimo_error TEXT,
        creado_en TEXT NOT NULL,
        registro_id INTEGER,
        enviado_en TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_permisos_pendientes_usuario
        ON permisos_pendientes (usuario_id, estado);
    `);
  }

  await db.execAsync(`PRAGMA user_version = ${VERSION}`);
}

/* ---------- cache clave/valor ---------- */

export async function leerCache<T>(clave: string): Promise<{ valor: T; actualizadoEn: number } | null> {
  const db = await obtenerDb();
  const fila = await db.getFirstAsync<{ valor: string; actualizado_en: number }>(
    'SELECT valor, actualizado_en FROM cache WHERE clave = ?',
    clave
  );

  if (!fila) return null;

  try {
    return { valor: JSON.parse(fila.valor) as T, actualizadoEn: fila.actualizado_en };
  } catch {
    return null;
  }
}

export async function guardarCache(clave: string, valor: unknown): Promise<void> {
  const db = await obtenerDb();
  await db.runAsync(
    'INSERT INTO cache (clave, valor, actualizado_en) VALUES (?, ?, ?) ' +
      'ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, actualizado_en = excluded.actualizado_en',
    clave,
    JSON.stringify(valor),
    Date.now()
  );
}

export async function borrarCache(clave: string): Promise<void> {
  const db = await obtenerDb();
  await db.runAsync('DELETE FROM cache WHERE clave = ?', clave);
}

/** Borra las claves que empiezan con el prefijo (por ejemplo, todo lo de un usuario). */
export async function borrarCachePorPrefijo(prefijo: string): Promise<void> {
  const db = await obtenerDb();
  await db.runAsync("DELETE FROM cache WHERE clave LIKE ? ESCAPE '\\'", prefijo.replace(/[%_\\]/g, '\\$&') + '%');
}
