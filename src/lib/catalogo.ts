import { crearAlmacen, useAlmacen } from '@/lib/almacen';
import { api, ApiError } from '@/lib/api';
import { borrarCache, guardarCache, leerCache } from '@/lib/db';
import type { Catalogo, Plantilla, Vehiculo } from '@/types';

/**
 * Catálogo offline: vehículos con sus documentos e incidentes abiertos, plantillas de
 * checklist con sus ítems y las listas del formulario de incidentes.
 *
 * Se descarga completo desde /catalogo y se guarda en la base local, así un conductor
 * puede abrir la ficha de un vehículo y llenar un checklist sin señal con los últimos
 * datos que alcanzó a bajar.
 */
const CLAVE = 'catalogo';

/** Con conexión, el catálogo se vuelve a pedir si tiene más de esto. */
const VIGENCIA_MS = 10 * 60 * 1000;

type EstadoCatalogo = {
  catalogo: Catalogo | null;
  /** Momento (ms) en que se guardó en el teléfono. */
  actualizadoEn: number | null;
  /** true hasta leer la base local por primera vez. */
  iniciando: boolean;
  actualizando: boolean;
  error: string | null;
};

export const almacenCatalogo = crearAlmacen<EstadoCatalogo>({
  catalogo: null,
  actualizadoEn: null,
  iniciando: true,
  actualizando: false,
  error: null,
});

export async function cargarCatalogoLocal(): Promise<void> {
  const guardado = await leerCache<Catalogo>(CLAVE).catch(() => null);

  almacenCatalogo.set((previo) => ({
    ...previo,
    catalogo: guardado?.valor ?? previo.catalogo,
    actualizadoEn: guardado?.actualizadoEn ?? previo.actualizadoEn,
    iniciando: false,
  }));
}

let enCurso: Promise<boolean> | null = null;

/**
 * Cambia cada vez que se borra el catálogo (cierre de sesión). Una descarga que estaba en
 * camino cuando se borró trae datos del usuario que salió: al volver no debe guardarlos.
 */
let generacion = 0;

/** Al cerrar sesión: el catálogo de un usuario no debe quedar para el siguiente. */
export async function olvidarCatalogo(): Promise<void> {
  generacion++;
  almacenCatalogo.set({ catalogo: null, actualizadoEn: null, iniciando: false, actualizando: false, error: null });
  await borrarCache(CLAVE).catch(() => {});
}

/**
 * Descarga el catálogo del servidor. Devuelve false si no se pudo (sin señal): en ese
 * caso se sigue trabajando con lo guardado.
 */
export function refrescarCatalogo(opciones: { soloSiVencido?: boolean } = {}): Promise<boolean> {
  const { actualizadoEn } = almacenCatalogo.get();

  if (opciones.soloSiVencido && actualizadoEn && Date.now() - actualizadoEn < VIGENCIA_MS) {
    return Promise.resolve(true);
  }

  enCurso ??= (async () => {
    const pedidaEn = generacion;

    almacenCatalogo.set((previo) => ({ ...previo, actualizando: true, error: null }));

    try {
      const catalogo = await api<Catalogo>('/catalogo', { espera: 30000 });

      // Se cerró la sesión mientras bajaba: esto es del usuario anterior, se descarta.
      if (pedidaEn !== generacion) return false;

      await guardarCache(CLAVE, catalogo);
      almacenCatalogo.set((previo) => ({ ...previo, catalogo, actualizadoEn: Date.now(), actualizando: false }));

      return true;
    } catch (error) {
      if (pedidaEn !== generacion) return false;

      almacenCatalogo.set((previo) => ({
        ...previo,
        actualizando: false,
        error: error instanceof ApiError ? error.message : 'No se pudieron actualizar los datos.',
      }));

      return false;
    } finally {
      enCurso = null;
    }
  })();

  return enCurso;
}

/** Vuelve a pedir un solo vehículo (al abrir su ficha) y lo reemplaza en el catálogo guardado. */
export async function refrescarVehiculo(id: number): Promise<Vehiculo | null> {
  const pedidaEn = generacion;
  const { vehiculo } = await api<{ vehiculo: Vehiculo }>(`/vehiculos/${id}`);
  const { catalogo } = almacenCatalogo.get();

  if (catalogo && pedidaEn === generacion) {
    const existe = catalogo.vehiculos.some((v) => v.id === id);
    const actualizado: Catalogo = {
      ...catalogo,
      vehiculos: existe ? catalogo.vehiculos.map((v) => (v.id === id ? vehiculo : v)) : [...catalogo.vehiculos, vehiculo],
    };

    almacenCatalogo.set((previo) => ({ ...previo, catalogo: actualizado }));
    await guardarCache(CLAVE, actualizado).catch(() => {});
  }

  return vehiculo;
}

/**
 * Datos del vehículo recién escaneado, que puede no estar en el catálogo descargado.
 *
 * `fuera_de_alcance` viene en true cuando es de otro proyecto: se le puede hacer el checklist
 * igual, pero no se guarda en el teléfono ni se muestra su documentación.
 */
export function vehiculoParaChecklist(id: number): Promise<{ vehiculo: Vehiculo; fuera_de_alcance: boolean }> {
  return api<{ vehiculo: Vehiculo; fuera_de_alcance: boolean }>(`/vehiculos/${id}/para-checklist`);
}

export function useCatalogo() {
  return useAlmacen(almacenCatalogo);
}

export function useVehiculo(id: number): Vehiculo | null {
  const { catalogo } = useCatalogo();

  return catalogo?.vehiculos.find((v) => v.id === id) ?? null;
}

export function plantillasPara(catalogo: Catalogo | null, vehiculo: Vehiculo | null): Plantilla[] {
  if (!catalogo || !vehiculo) return [];

  return catalogo.plantillas.filter((p) => p.tipo_vehiculo_id === vehiculo.tipo_vehiculo_id);
}
