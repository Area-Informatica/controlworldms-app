import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';

import { crearAlmacen, useAlmacen } from '@/lib/almacen';

/**
 * Conectividad del teléfono. Es solo una pista para la interfaz y para decidir cuándo
 * intentar sincronizar: lo que manda es si la llamada al servidor responde o no.
 */
export const almacenRed = crearAlmacen({ enLinea: true });

function estaEnLinea(estado: NetInfoState): boolean {
  // isInternetReachable es null mientras el sistema todavía no lo comprueba: se asume que sí.
  return estado.isConnected !== false && estado.isInternetReachable !== false;
}

/** Empieza a escuchar cambios de red. `alRecuperar` se llama al pasar de sin conexión a con conexión. */
export function escucharRed(alRecuperar: () => void): () => void {
  return NetInfo.addEventListener((estado) => {
    const enLinea = estaEnLinea(estado);
    const antes = almacenRed.get().enLinea;

    almacenRed.set({ enLinea });

    if (enLinea && !antes) alRecuperar();
  });
}

export function useEnLinea(): boolean {
  return useAlmacen(almacenRed).enLinea;
}
