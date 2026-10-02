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
 * Si el teléfono puede apuntar la app a otro servidor.
 *
 * Solo en desarrollo (Expo Go, `npx expo start`), para probar contra el computador. En una
 * app publicada el servidor es el que se compiló: si cualquiera pudiera cambiarlo, bastaría
 * convencer a un conductor de escribir otra dirección para quedarse con su contraseña.
 * La excepción es un build sin servidor compilado, que sin esto no tendría cómo funcionar.
 */
export function servidorEditable(): boolean {
  return __DEV__ || SERVIDOR_POR_DEFECTO === '';
}

/**
 * Servidor en uso: el definido al compilar o, donde se permite cambiarlo (ver
 * servidorEditable), el que se haya configurado en la pantalla de ingreso.
 */
export function obtenerServidor(): string {
  if (!servidorEditable()) return SERVIDOR_POR_DEFECTO;

  try {
    return Storage.getItemSync(CLAVE_SERVIDOR) || SERVIDOR_POR_DEFECTO;
  } catch {
    return SERVIDOR_POR_DEFECTO;
  }
}

export function guardarServidor(url: string): string {
  if (!servidorEditable()) return SERVIDOR_POR_DEFECTO;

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
