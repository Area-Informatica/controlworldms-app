import type { Borrador } from '@/lib/borrador';
import type { CargaChecklist, DocumentoVehiculo, Plantilla, ResumenLocal, Vehiculo } from '@/types';

/** "Hoy" fijo de las pruebas: 1 de octubre de 2026. */
export const HOY = new Date(2026, 9, 1);

/** Fecha YYYY-MM-DD a `dias` de HOY. */
export function dia(dias: number): string {
  const f = new Date(2026, 9, 1 + dias);

  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

export function documento(id: number | null, tipo: number, termino: string | null, alerta = 30): DocumentoVehiculo {
  return {
    id,
    tipo_documento_id: tipo,
    nombre: `Documento ${tipo}`,
    fecha_inicial: null,
    fecha_termino: termino,
    dias_alerta: alerta,
    estado: 'activo',
    tiene_archivo: id !== null,
    actualizado_en: null,
  };
}

export const vehiculo: Vehiculo = {
  id: 4,
  patente: 'ABCD12',
  marca: 'Toyota',
  modelo: 'Hilux',
  anio: 2022,
  status: 'ACTIVO',
  tipo_combustible: 'Diesel',
  tipo_vehiculo_id: 1,
  tipo_vehiculo: 'Camioneta',
  proyecto: 'Contrato X',
  centro_costo: 'DSAL',
  kilometraje: 132000,
  kilometraje_proxima_mantencion: 140000,
  fecha_ultima_mantencion: null,
  incidentes_pendientes: [],
  // Vigente (sin vencimiento), vencido hace años y uno exigido que falta.
  documentos: [documento(10, 100, null), documento(11, 101, '2020-01-01'), documento(null, 102, null)],
};

const item = (id: number, nombre: string, clase: Plantilla['items'][number]['clase'], tipoDocumento: number | null = null) => ({
  id,
  nombre,
  descripcion: null,
  clase,
  categoria: null,
  tipo_documento_id: tipoDocumento,
  obligatorio: true,
});

export const plantilla: Plantilla = {
  id: 7,
  nombre: 'Inspección pre-uso',
  descripcion: null,
  tipo_vehiculo_id: 1,
  items: [
    item(1, 'Luces', 'SI_NO'),
    item(2, 'Frenos', 'SI_NO'),
    item(3, 'Extintor', 'SI_NO'),
    item(4, 'Foto frontal', 'FOTO'),
    item(5, 'Foto trasera', 'FOTO'),
    item(6, 'Permiso de circulación', 'DOCUMENTO', 100),
    item(7, 'SOAP', 'DOCUMENTO', 101),
    item(8, 'Revisión técnica', 'DOCUMENTO', 102),
  ],
};

export const borradorVacio: Borrador = {
  uuid: 'uuid-1',
  plantillaId: 7,
  kilometraje: '',
  respuestas: {},
  incidentes: [],
  iniciadoEn: HOY.toISOString(),
};

export const borradorCompleto: Borrador = {
  ...borradorVacio,
  kilometraje: '132500',
  respuestas: {
    1: { respuesta: 'cumple', observaciones: '', foto: null },
    2: { respuesta: 'no_cumple', observaciones: '  pastillas gastadas ', foto: null },
    3: { respuesta: 'no_aplica', observaciones: 'no se envía', foto: null },
    4: { respuesta: 'cumple', observaciones: '', foto: 'file:///foto4.jpg' },
    5: { respuesta: 'no_aplica', observaciones: '', foto: 'file:///foto5.jpg' },
  },
  incidentes: [{ tipo: 'RAYON', severidad: 'MEDIA', ubicacion: '', descripcion: 'Rayón en parachoques', foto: 'file:///inc.jpg' }],
};

export const resumen: ResumenLocal = { total: 8, cumplen: 3, no_cumplen: 3, no_aplica: 2, porcentaje: 50, incidentes: 1 };

export function carga(uuid: string, realizadoEn = '2026-10-01T10:00:00.000Z'): CargaChecklist {
  return {
    client_uuid: uuid,
    vehiculo_id: 4,
    checklist_base_id: 7,
    kilometraje: 132500,
    realizado_en: realizadoEn,
    detalles: [{ item_id: 1, cumple: true, no_aplica: false, observaciones: null }],
    fotos: [{ item_id: 4, uri: 'file:///foto4.jpg' }],
    incidentes: [{ tipo: 'RAYON', severidad: 'MEDIA', ubicacion: null, descripcion: 'Rayón en parachoques', foto: 'file:///inc.jpg' }],
    firma: 'file:///firma.png',
  };
}
