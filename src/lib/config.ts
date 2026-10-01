import Storage from 'expo-sqlite/kv-store';

const CLAVE_SERVIDOR = 'servidor_url';

/** Prefijo de la API móvil en el backend (routes/api.php → app/v1). */
export const RUTA_API = '/api/app/v1';

/** Dirección del backend definida al compilar (archivo .env → EXPO_PUBLIC_API_URL). */
export const SERVIDOR_POR_DEFECTO = normalizarUrl(process.env.EXPO_PUBLIC_API_URL ?? '');

export function normalizarUrl(url: string): string {
  const limpia = url.trim().replace(/\/+$/, '');

  if (!limpia) return '';

  return /^https?:\/\//i.test(limpia) ? limpia : `https://${limpia}`;
}

/**
 * Servidor en uso: el que se haya configurado en el teléfono (pantalla de ingreso →
 * "Servidor") o, si no hay, el definido al compilar.
 */
export function obtenerServidor(): string {
  try {
    return Storage.getItemSync(CLAVE_SERVIDOR) || SERVIDOR_POR_DEFECTO;
  } catch {
    return SERVIDOR_POR_DEFECTO;
  }
}

export function guardarServidor(url: string): string {
  const normalizada = normalizarUrl(url);

  if (!normalizada || normalizada === SERVIDOR_POR_DEFECTO) {
    Storage.removeItemSync(CLAVE_SERVIDOR);
    return SERVIDOR_POR_DEFECTO;
  }

  Storage.setItemSync(CLAVE_SERVIDOR, normalizada);
  return normalizada;
}

export function urlApi(ruta: string): string {
  return `${obtenerServidor()}${RUTA_API}${ruta.startsWith('/') ? ruta : `/${ruta}`}`;
}
