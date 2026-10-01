import { crearAlmacen, useAlmacen } from '@/lib/almacen';
import type { Vehiculo } from '@/types';

/**
 * Registro del último QR de vehículo leído con la cámara.
 *
 * El checklist solo se puede iniciar después de escanear el adhesivo del vehículo: es lo
 * que asegura que el conductor está frente a él y no lo eligió de una lista. Por eso este
 * dato vive solo en memoria (no se guarda en el teléfono) y vence a los pocos minutos:
 * al cerrar la app o dejar pasar el tiempo hay que escanear de nuevo.
 *
 * Si el vehículo no es de los proyectos del usuario igual se le puede hacer el checklist,
 * pero no está en el catálogo descargado. Para esos casos acá se guarda también el vehículo
 * que devolvió el servidor, que es lo único que lo mantiene disponible: al terminar el
 * checklist o cerrar la app desaparece, y no aparece en el listado de Vehículos.
 */
const VIGENCIA_MS = 15 * 60 * 1000;

type Escaneo = { vehiculo: Vehiculo; hora: number };

const almacenEscaneo = crearAlmacen<Escaneo | null>(null);

/** Lo llama únicamente el lector de QR al leer un código válido. */
export function registrarEscaneo(vehiculo: Vehiculo): void {
  almacenEscaneo.set({ vehiculo, hora: Date.now() });
}

/** Al terminar el checklist: el siguiente exige escanear otra vez. */
export function olvidarEscaneo(): void {
  almacenEscaneo.set(null);
}

function vigente(escaneo: Escaneo | null, vehiculoId: number): boolean {
  return escaneo !== null && escaneo.vehiculo.id === vehiculoId && Date.now() - escaneo.hora < VIGENCIA_MS;
}

export function escaneoVigente(vehiculoId: number): boolean {
  return vigente(almacenEscaneo.get(), vehiculoId);
}

/** Igual que escaneoVigente, pero la pantalla se actualiza cuando se registra un escaneo. */
export function useEscaneoVigente(vehiculoId: number): boolean {
  const escaneo = useAlmacen(almacenEscaneo);

  return vigente(escaneo, vehiculoId);
}

/**
 * El vehículo recién escaneado, para los que no están en el catálogo descargado porque son
 * de otro proyecto. Devuelve null si el escaneo venció o es de otro vehículo.
 */
export function useVehiculoEscaneado(vehiculoId: number): Vehiculo | null {
  const escaneo = useAlmacen(almacenEscaneo);

  return vigente(escaneo, vehiculoId) ? escaneo!.vehiculo : null;
}
