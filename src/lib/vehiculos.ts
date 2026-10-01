import type { Tono } from '@/constants/theme';
import { aFecha, diasEntre } from '@/lib/formato';
import type { DocumentoVehiculo, EstadoDocumento, EstadoRegistro, Severidad, Vehiculo } from '@/types';

/**
 * Estado de un documento calculado en el teléfono con la fecha de hoy.
 *
 * Los datos guardados pueden tener días: un documento que estaba "activo" al descargarlo
 * puede haber vencido desde entonces. Es la misma regla que DocumentoVehiculo::calculateEstado
 * del backend (que igual la recalcula al recibir el checklist).
 */
export function estadoDocumento(doc: DocumentoVehiculo, hoy: Date = new Date()): EstadoDocumento {
  if (doc.id === null) return 'sin_documento';

  const termino = aFecha(doc.fecha_termino);

  if (!termino) return 'activo';

  const dias = diasEntre(hoy, termino);

  if (dias > (doc.dias_alerta || 30)) return 'activo';

  return dias >= 0 ? 'por_vencer' : 'vencido';
}

export const ETIQUETA_DOCUMENTO: Record<EstadoDocumento, { texto: string; tono: Tono }> = {
  activo: { texto: 'Vigente', tono: 'success' },
  por_vencer: { texto: 'Por vencer', tono: 'warning' },
  vencido: { texto: 'Vencido', tono: 'danger' },
  sin_documento: { texto: 'Sin documento', tono: 'neutral' },
};

export function resumenDocumentos(vehiculo: Vehiculo) {
  const resumen = { total: vehiculo.documentos.length, vigentes: 0, porVencer: 0, vencidos: 0, faltantes: 0 };

  for (const doc of vehiculo.documentos) {
    const estado = estadoDocumento(doc);

    if (estado === 'activo') resumen.vigentes++;
    else if (estado === 'por_vencer') resumen.porVencer++;
    else if (estado === 'vencido') resumen.vencidos++;
    else resumen.faltantes++;
  }

  return resumen;
}

/** Una sola frase sobre la documentación del vehículo, con lo más grave primero. */
export function estadoDocumental(vehiculo: Vehiculo): { texto: string; tono: Tono } {
  const r = resumenDocumentos(vehiculo);

  if (r.total === 0) return { texto: 'Sin documentos', tono: 'neutral' };
  if (r.vencidos > 0) return { texto: r.vencidos === 1 ? '1 vencido' : `${r.vencidos} vencidos`, tono: 'danger' };
  if (r.faltantes > 0) return { texto: r.faltantes === 1 ? '1 faltante' : `${r.faltantes} faltantes`, tono: 'danger' };
  if (r.porVencer > 0) return { texto: `${r.porVencer} por vencer`, tono: 'warning' };

  return { texto: 'Documentos al día', tono: 'success' };
}

export function descripcionVehiculo(v: Pick<Vehiculo, 'marca' | 'modelo'> & { anio?: Vehiculo['anio'] }): string {
  return [v.marca, v.modelo, v.anio].filter(Boolean).join(' ');
}

export const TONO_SEVERIDAD: Record<Severidad, Tono> = {
  BAJA: 'success',
  MEDIA: 'warning',
  ALTA: 'danger',
  CRITICA: 'danger',
};

export const ETIQUETA_SEVERIDAD: Record<Severidad, string> = {
  BAJA: 'Baja',
  MEDIA: 'Media',
  ALTA: 'Alta',
  CRITICA: 'Crítica',
};

/** Igual que la web: un registro pendiente sin firma de supervisor se muestra como "Firma pendiente". */
export function etiquetaRegistro(estado: EstadoRegistro, firmaPendiente: boolean): { texto: string; tono: Tono } {
  if (estado === 'APROBADO') return { texto: 'Aprobado', tono: 'success' };
  if (estado === 'RECHAZADO') return { texto: 'Rechazado', tono: 'danger' };

  return firmaPendiente ? { texto: 'Firma pendiente', tono: 'warning' } : { texto: 'En revisión', tono: 'info' };
}

export function tonoCumplimiento(porcentaje: number): Tono {
  if (porcentaje >= 80) return 'success';

  return porcentaje >= 50 ? 'warning' : 'danger';
}

/**
 * Extrae el id del vehículo del QR pegado en el vehículo. El adhesivo codifica la URL
 * pública de la web (…/vehiculo/qr/{id}); también se acepta el número solo.
 */
export function idDesdeQr(contenido: string): number | null {
  const texto = contenido.trim();
  const coincidencia = /vehiculo\/qr\/(\d+)/i.exec(texto) ?? /^(\d+)$/.exec(texto);

  return coincidencia ? Number(coincidencia[1]) : null;
}

export function filtrarVehiculos(vehiculos: Vehiculo[], busqueda: string): Vehiculo[] {
  const termino = normalizar(busqueda);

  if (!termino) return vehiculos;

  return vehiculos.filter((v) =>
    normalizar([v.patente, v.marca, v.modelo, v.tipo_vehiculo, v.centro_costo, v.proyecto].filter(Boolean).join(' ')).includes(termino)
  );
}

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, '')
    .trim();
}
