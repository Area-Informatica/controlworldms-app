import type { EquipoMp, ParticulaMp } from '@/types';

export const ETIQUETAS_MP: Record<ParticulaMp, string> = {
  pm1: 'PM1', pm25: 'PM2.5', pm4: 'PM4.25', pm10: 'PM10', tsp_average: 'TSP',
};

export type UnidadMp = 'µg/m³' | 'mg/m³';

export function valorMp(valor: number | null | undefined, unidad: UnidadMp): string {
  if (valor == null || !Number.isFinite(Number(valor))) return '—';
  return (Number(valor) / (unidad === 'mg/m³' ? 1000 : 1)).toLocaleString('es-CL', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

export function eficienciaMp(valorUg: number | null | undefined, lineaBaseMg: number): number | null {
  if (valorUg == null || !Number.isFinite(Number(valorUg)) || !Number.isFinite(lineaBaseMg)) return null;
  if (lineaBaseMg <= 0) return 0;
  return Math.max(0, Math.min(100, (1 - Number(valorUg) / 1000 / lineaBaseMg) * 100));
}

export function estadoConcentracionMp(valor: number | null | undefined, esReferencia: boolean, lineaBase: number): 'Sin dato' | 'Referencia' | 'Normal' | 'En límite' | 'Sobre umbral' {
  if (valor == null || !Number.isFinite(Number(valor))) return 'Sin dato';
  if (!esReferencia) return 'Referencia';
  const eficiencia = eficienciaMp(valor, lineaBase) ?? 0;
  return eficiencia >= 85 ? 'Normal' : eficiencia >= 80 ? 'En límite' : 'Sobre umbral';
}

export function estadoEquipoMp(fecha: string | null | undefined, ahora = Date.now()): 'En línea' | 'Desactualizado' | 'Sin conexión' {
  if (!fecha) return 'Sin conexión';
  const instante = new Date(fecha).getTime();
  if (!Number.isFinite(instante)) return 'Sin conexión';
  const minutos = Math.abs(ahora - instante) / 60000;
  return minutos <= 10 ? 'En línea' : minutos <= 60 ? 'Desactualizado' : 'Sin conexión';
}

export function filtrarEquiposMp(equipos: EquipoMp[], busqueda: string): EquipoMp[] {
  const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const texto = normalizar(busqueda.trim());
  return equipos.filter((e) => normalizar([e.nombre, e.device_id, e.ubicacion, e.centro_costo].filter(Boolean).join(' ')).includes(texto));
}

/** Fecha local explícita sin depender de la interpretación ambigua de Date.parse. */
export function fechaHoraMp(texto: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(texto.trim());
  if (!m) return null;
  const [, a, mes, dia, hora, minuto] = m.map(Number);
  const fecha = new Date(a, mes - 1, dia, hora, minuto);
  return fecha.getFullYear() === a && fecha.getMonth() === mes - 1 && fecha.getDate() === dia && fecha.getHours() === hora && fecha.getMinutes() === minuto ? fecha : null;
}

export function fechaIsoMp(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

export function inicioSemanaMp(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() - (fecha.getDay() + 6) % 7);
}

/** ISO 8601: el jueves determina el año de la semana. UTC evita saltos por horario de verano. */
export function semanaIsoMp(fecha: Date): string {
  const jueves = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()));
  jueves.setUTCDate(jueves.getUTCDate() + 4 - (jueves.getUTCDay() || 7));
  const anio = jueves.getUTCFullYear();
  const inicio = Date.UTC(anio, 0, 1);
  const semana = Math.ceil(((jueves.getTime() - inicio) / 86400000 + 1) / 7);
  return `${anio}-W${String(semana).padStart(2, '0')}`;
}
