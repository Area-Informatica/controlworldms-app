import { useSyncExternalStore } from 'react';

/**
 * Estado compartido mínimo. Vive fuera de React porque la sincronización (cola de envío,
 * catálogo, conectividad) corre aunque no haya una pantalla montada.
 */
export type Almacen<T> = {
  get: () => T;
  set: (siguiente: T | ((previo: T) => T)) => void;
  subscribe: (oyente: () => void) => () => void;
};

export function crearAlmacen<T>(inicial: T): Almacen<T> {
  let estado = inicial;
  const oyentes = new Set<() => void>();

  return {
    get: () => estado,
    set: (siguiente) => {
      const nuevo = typeof siguiente === 'function' ? (siguiente as (previo: T) => T)(estado) : siguiente;

      if (Object.is(nuevo, estado)) return;

      estado = nuevo;
      oyentes.forEach((oyente) => oyente());
    },
    subscribe: (oyente) => {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
  };
}

export function useAlmacen<T>(almacen: Almacen<T>): T {
  return useSyncExternalStore(almacen.subscribe, almacen.get, almacen.get);
}
