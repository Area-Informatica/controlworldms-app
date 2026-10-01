import { borrarCarpeta } from '@/lib/archivos';
import { borrarCache, guardarCache, leerCache } from '@/lib/db';
import type { IncidenteNuevo, RespuestaItem } from '@/types';

/**
 * Borrador de un checklist en curso. Se guarda a medida que el conductor responde para
 * que cerrar la app, una llamada o quedarse sin batería no obliguen a empezar de nuevo.
 * La firma no se guarda: se firma al final, sobre el checklist ya completo.
 */
export type Borrador = {
  /** Identificador del checklist; también nombra la carpeta de sus fotos. */
  uuid: string;
  plantillaId: number | null;
  kilometraje: string;
  respuestas: Record<number, RespuestaItem>;
  incidentes: IncidenteNuevo[];
  iniciadoEn: string;
};

/** Pasado este tiempo un borrador ya no representa el estado actual del vehículo. */
const VIGENCIA_MS = 24 * 60 * 60 * 1000;

const clave = (usuarioId: number, vehiculoId: number) => `borrador:${usuarioId}:${vehiculoId}`;

export async function leerBorrador(usuarioId: number, vehiculoId: number): Promise<Borrador | null> {
  const guardado = await leerCache<Borrador>(clave(usuarioId, vehiculoId)).catch(() => null);

  if (!guardado) return null;

  if (Date.now() - guardado.actualizadoEn > VIGENCIA_MS) {
    await descartarBorrador(usuarioId, vehiculoId, guardado.valor.uuid);
    return null;
  }

  return guardado.valor;
}

export function guardarBorrador(usuarioId: number, vehiculoId: number, borrador: Borrador): Promise<void> {
  return guardarCache(clave(usuarioId, vehiculoId), borrador);
}

/** Quita el borrador pero conserva sus fotos: se usa al terminar, cuando pasan a la cola de envío. */
export function cerrarBorrador(usuarioId: number, vehiculoId: number): Promise<void> {
  return borrarCache(clave(usuarioId, vehiculoId));
}

/** Quita el borrador y sus fotos. */
export async function descartarBorrador(usuarioId: number, vehiculoId: number, uuid: string): Promise<void> {
  await borrarCache(clave(usuarioId, vehiculoId));
  borrarCarpeta(uuid);
}
