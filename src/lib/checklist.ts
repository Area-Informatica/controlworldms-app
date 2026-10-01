import { estadoDocumento } from '@/lib/vehiculos';
import type { Borrador } from '@/lib/borrador';
import type { CargaChecklist, DocumentoVehiculo, ItemPlantilla, Plantilla, RespuestaItem, ResumenLocal, Vehiculo } from '@/types';

/**
 * Reglas del checklist en el teléfono. Son las mismas del formulario web y del servidor
 * (que es quien decide al recibirlo): un ítem documental cumple si el documento está
 * vigente, uno de foto cumple si tiene foto, y el resto lo marca el conductor.
 */

export const RESPUESTA_VACIA: RespuestaItem = { respuesta: null, observaciones: '', foto: null };

export function respuestaDe(borrador: Borrador, item: ItemPlantilla): RespuestaItem {
  return borrador.respuestas[item.id] ?? RESPUESTA_VACIA;
}

export function documentoDe(vehiculo: Vehiculo, item: ItemPlantilla): DocumentoVehiculo | null {
  if (!item.tipo_documento_id) return null;

  return vehiculo.documentos.find((d) => d.tipo_documento_id === item.tipo_documento_id && d.id !== null) ?? null;
}

/** ¿El conductor ya resolvió este ítem? Los documentales se resuelven solos. */
export function estaRespondido(item: ItemPlantilla, respuesta: RespuestaItem): boolean {
  if (item.clase === 'DOCUMENTO') return true;
  if (respuesta.respuesta === 'no_aplica') return true;
  if (item.clase === 'FOTO') return respuesta.foto !== null;

  return respuesta.respuesta !== null;
}

function cumple(item: ItemPlantilla, respuesta: RespuestaItem, vehiculo: Vehiculo): boolean {
  if (item.clase === 'DOCUMENTO') {
    const documento = documentoDe(vehiculo, item);

    return documento !== null && estadoDocumento(documento) === 'activo';
  }

  if (item.clase === 'FOTO') return respuesta.foto !== null;

  return respuesta.respuesta === 'cumple';
}

export function calcularResumen(plantilla: Plantilla | null, borrador: Borrador, vehiculo: Vehiculo): ResumenLocal {
  const items = plantilla?.items ?? [];
  let noAplica = 0;
  let cumplen = 0;

  for (const item of items) {
    const respuesta = respuestaDe(borrador, item);

    if (respuesta.respuesta === 'no_aplica') noAplica++;
    else if (cumple(item, respuesta, vehiculo)) cumplen++;
  }

  const aplicables = items.length - noAplica;

  return {
    total: items.length,
    cumplen,
    no_cumplen: aplicables - cumplen,
    no_aplica: noAplica,
    porcentaje: aplicables > 0 ? Math.round((cumplen / aplicables) * 100) : 0,
    incidentes: borrador.incidentes.length,
  };
}

/** Arma lo que se guarda en la cola de envío a partir del borrador terminado. */
export function armarCarga(plantilla: Plantilla, borrador: Borrador, vehiculo: Vehiculo, firma: string): CargaChecklist {
  const fotos: CargaChecklist['fotos'] = [];

  const detalles = plantilla.items.map((item) => {
    const respuesta = respuestaDe(borrador, item);
    const noAplica = respuesta.respuesta === 'no_aplica';

    if (item.clase === 'FOTO' && respuesta.foto && !noAplica) {
      fotos.push({ item_id: item.id, uri: respuesta.foto });
    }

    return {
      item_id: item.id,
      cumple: !noAplica && cumple(item, respuesta, vehiculo),
      no_aplica: noAplica,
      observaciones: noAplica ? null : respuesta.observaciones.trim() || null,
    };
  });

  return {
    client_uuid: borrador.uuid,
    vehiculo_id: vehiculo.id,
    checklist_base_id: plantilla.id,
    kilometraje: Number(borrador.kilometraje),
    realizado_en: new Date().toISOString(),
    detalles,
    fotos,
    incidentes: borrador.incidentes.map((incidente) => ({
      tipo: incidente.tipo,
      severidad: incidente.severidad,
      ubicacion: incidente.ubicacion || null,
      descripcion: incidente.descripcion,
      foto: incidente.foto,
    })),
    firma,
  };
}

/** Devuelve el problema del kilometraje ingresado, o null si es válido. */
export function errorKilometraje(texto: string): string | null {
  if (texto.trim() === '') return 'El kilometraje actual es obligatorio.';

  const valor = Number(texto);

  if (!Number.isInteger(valor) || valor < 0) return 'Ingrese un número entero.';
  if (valor > 9999999) return 'El kilometraje es demasiado alto.';

  return null;
}

export function tieneAvance(borrador: Borrador): boolean {
  return (
    borrador.kilometraje.trim() !== '' ||
    borrador.incidentes.length > 0 ||
    Object.values(borrador.respuestas).some((r) => r.respuesta !== null || r.foto !== null || r.observaciones !== '')
  );
}
