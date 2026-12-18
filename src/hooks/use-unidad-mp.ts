import { crearAlmacen, useAlmacen } from '@/lib/almacen';
import type { UnidadMp } from '@/lib/monitoreo-mp';

const preferenciaUnidad = crearAlmacen<UnidadMp>('µg/m³');

function cambiarUnidad() {
  preferenciaUnidad.set((unidad) => unidad === 'µg/m³' ? 'mg/m³' : 'µg/m³');
}

/** La unidad se comparte entre todas las pantallas del módulo durante la ejecución de la app. */
export function useUnidadMp() {
  return { unidad: useAlmacen(preferenciaUnidad), cambiarUnidad };
}
