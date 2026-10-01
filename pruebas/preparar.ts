/**
 * Preparación común de las pruebas: los módulos nativos que no existen fuera de un
 * teléfono se reemplazan por versiones mínimas.
 */

// Base local: se usa el SQLite que trae Node, de modo que las consultas reales de
// src/lib/db.ts y src/lib/cola.ts se ejecutan de verdad.
jest.mock('expo-sqlite', () => {
  const { DatabaseSync } = require('node:sqlite');

  const adaptar = (db: any) => ({
    execAsync: async (sql: string) => {
      db.exec(sql);
    },
    runAsync: async (sql: string, ...parametros: unknown[]) => {
      const resultado = db.prepare(sql).run(...parametros.flat());

      return { changes: Number(resultado.changes), lastInsertRowId: Number(resultado.lastInsertRowid) };
    },
    getAllAsync: async (sql: string, ...parametros: unknown[]) => db.prepare(sql).all(...parametros.flat()),
    getFirstAsync: async (sql: string, ...parametros: unknown[]) => db.prepare(sql).get(...parametros.flat()) ?? null,
  });

  return { openDatabaseAsync: async () => adaptar(new DatabaseSync(':memory:')) };
});

jest.mock('expo-sqlite/kv-store', () => {
  const datos = new Map<string, string>();

  return {
    __esModule: true,
    default: {
      getItem: async (clave: string) => datos.get(clave) ?? null,
      setItem: async (clave: string, valor: string) => void datos.set(clave, valor),
      removeItem: async (clave: string) => void datos.delete(clave),
      getItemSync: (clave: string) => datos.get(clave) ?? null,
      setItemSync: (clave: string, valor: string) => void datos.set(clave, valor),
      removeItemSync: (clave: string) => void datos.delete(clave),
    },
  };
});

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
