import { fetch as expoFetch } from 'expo/fetch';

import { obtenerServidor, urlApi } from '@/lib/config';

/**
 * Cliente de la API móvil. Todas las llamadas pasan por acá para que el token, los
 * tiempos de espera y la traducción de errores sean iguales en toda la app.
 */

export class ApiError extends Error {
  /** 0 cuando no hubo respuesta del servidor (sin señal, tiempo de espera, servidor caído). */
  status: number;
  /** Errores por campo de una respuesta 422 de Laravel. */
  errores: Record<string, string[]>;
  datos: any;

  constructor(mensaje: string, status: number, errores: Record<string, string[]> = {}, datos: any = null) {
    super(mensaje);
    this.name = 'ApiError';
    this.status = status;
    this.errores = errores;
    this.datos = datos;
  }

  /** Sin respuesta del servidor: conviene reintentar más tarde. */
  get sinConexion() {
    return this.status === 0;
  }

  /** Fallos pasajeros del servidor (caído, saturado o en mantención). */
  get reintentable() {
    return this.status === 0 || this.status === 408 || this.status === 429 || this.status >= 500;
  }

  /** Primer mensaje de validación, si hay. */
  get primerError(): string | null {
    const primero = Object.values(this.errores)[0];
    return primero?.[0] ?? null;
  }
}

let token: string | null = null;
let alExpirar: (() => void) | null = null;

export function definirToken(nuevo: string | null) {
  token = nuevo;
}

export function obtenerToken() {
  return token;
}

/** La sesión registra acá qué hacer cuando el servidor rechaza el token (401). */
export function alExpirarSesion(manejador: (() => void) | null) {
  alExpirar = manejador;
}

export function cabecerasAuth(): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

type Opciones = {
  metodo?: 'GET' | 'POST';
  cuerpo?: Record<string, unknown> | FormData;
  consulta?: Record<string, string | number | null | undefined>;
  /** Milisegundos antes de abandonar. Las subidas con fotos necesitan más. */
  espera?: number;
  /** El login responde 401/403 con significado propio: no debe cerrar la sesión. */
  sinSesion?: boolean;
};

export async function api<T>(ruta: string, opciones: Opciones = {}): Promise<T> {
  const { metodo = 'GET', cuerpo, consulta, espera = 20000, sinSesion = false } = opciones;

  if (!obtenerServidor()) {
    throw new ApiError('Falta configurar la dirección del servidor.', 0);
  }

  let url = urlApi(ruta);

  if (consulta) {
    const pares = Object.entries(consulta)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    if (pares.length) url += `?${pares.join('&')}`;
  }

  const esFormulario = typeof FormData !== 'undefined' && cuerpo instanceof FormData;
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), espera);

  let respuesta: Response;

  try {
    respuesta = await (esFormulario ? expoFetch : fetch)(url, {
      method: metodo,
      headers: {
        Accept: 'application/json',
        ...(cuerpo && !esFormulario ? { 'Content-Type': 'application/json' } : {}),
        ...(sinSesion ? {} : cabecerasAuth()),
      },
      body: cuerpo ? (esFormulario ? (cuerpo as FormData) : JSON.stringify(cuerpo)) : undefined,
      signal: control.signal,
    });
  } catch {
    throw new ApiError(
      control.signal.aborted
        ? 'El servidor tardó demasiado en responder.'
        : 'No se pudo conectar con el servidor. Revise su conexión.',
      0
    );
  } finally {
    clearTimeout(temporizador);
  }

  let datos: any = null;
  const texto = await respuesta.text();

  if (texto) {
    try {
      datos = JSON.parse(texto);
    } catch {
      datos = null;
    }
  }

  if (respuesta.ok) {
    return datos as T;
  }

  if (respuesta.status === 401 && !sinSesion) {
    alExpirar?.();
    throw new ApiError('Su sesión expiró. Ingrese nuevamente.', 401);
  }

  throw new ApiError(mensajeDeError(respuesta.status, datos), respuesta.status, datos?.errors ?? {}, datos);
}

function mensajeDeError(status: number, datos: any): string {
  const primero = datos?.errors ? (Object.values(datos.errors)[0] as string[] | undefined)?.[0] : null;

  if (primero) return primero;
  if (typeof datos?.message === 'string' && datos.message && status < 500) return datos.message;

  switch (status) {
    case 403:
      return 'No tiene permiso para realizar esta acción.';
    case 404:
      return 'No se encontró lo solicitado.';
    case 413:
      return 'El envío es demasiado grande para el servidor.';
    case 429:
      return 'Demasiados intentos. Espere un momento.';
    default:
      return status >= 500 ? 'El servidor tuvo un problema. Intente más tarde.' : 'No se pudo completar la solicitud.';
  }
}
