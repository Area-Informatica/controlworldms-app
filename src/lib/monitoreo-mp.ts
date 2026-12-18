import type { EquipoMp, ParticulaMp } from '@/types';

export const ETIQUETAS_MP: Record<ParticulaMp, string> = {
  pm1: 'PM1', pm25: 'PM2.5', pm4: 'PM4.25', pm10: 'PM10', tsp_average: 'TSP',
};

export type UnidadMp = 'µg/m³' | 'mg/m³';
const MINUTOS_SIN_CONEXION = 60;

/** Los reportes y las líneas base llegan en mg/m³ desde la API. */
export function mgEnUnidadMp(valor: number | null | undefined, unidad: UnidadMp): number | null {
  if (valor == null || !Number.isFinite(Number(valor))) return null;
  return Number(valor) * (unidad === 'µg/m³' ? 1000 : 1);
}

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
  const instante = instanteMp(fecha);
  if (!instante) return 'Sin conexión';
  const minutos = Math.abs(ahora - instante.getTime()) / 60000;
  return minutos <= 10 ? 'En línea' : minutos <= MINUTOS_SIN_CONEXION ? 'Desactualizado' : 'Sin conexión';
}

/** Alerta por una lectura anterior al límite de desconexión, con un instante válido. */
export function lecturaAtrasadaMp(fecha: ValorFecha, ahora = Date.now()): boolean {
  const instante = instanteMp(fecha);
  return instante != null && ahora - instante.getTime() > MINUTOS_SIN_CONEXION * 60000;
}

export function filtrarEquiposMp(equipos: EquipoMp[], busqueda: string): EquipoMp[] {
  const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const texto = normalizar(busqueda.trim());
  return equipos.filter((e) => normalizar([e.nombre, e.device_id, e.ubicacion, e.centro_costo].filter(Boolean).join(' ')).includes(texto));
}

export const ZONA_HORARIA_MP = 'America/Santiago';
const DIA_MS = 86400000;
const dos = (n: number) => String(n).padStart(2, '0');
type ValorFecha = string | number | Date | null | undefined;
type PartesFecha = { anio: number; mes: number; dia: number; horas: number; minutos: number; segundos: number };

const formatoSantiago = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONA_HORARIA_MP, calendar: 'gregory', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
});

function partesSantiago(fecha: Date): PartesFecha {
  // en-GB produce día, mes, año y hora de 24 h. Usar format también es compatible
  // con las versiones de Hermes en iOS que no implementan formatToParts.
  const [dia, mes, anio, horas, minutos, segundos] = formatoSantiago.format(fecha).match(/\d+/g)!.map(Number);
  return { anio, mes, dia, horas: horas % 24, minutos, segundos };
}

function tiempoCivil(partes: PartesFecha): number {
  return Date.UTC(partes.anio, partes.mes - 1, partes.dia, partes.horas, partes.minutos, partes.segundos);
}

/** Resuelve una hora de Chile continental usando las reglas de zona de la fecha elegida. */
function resolverHoraSantiago(partes: PartesFecha): Date | null {
  const civil = tiempoCivil(partes);
  const comprobacion = new Date(civil);
  if (comprobacion.getUTCFullYear() !== partes.anio || comprobacion.getUTCMonth() !== partes.mes - 1 ||
    comprobacion.getUTCDate() !== partes.dia || comprobacion.getUTCHours() !== partes.horas ||
    comprobacion.getUTCMinutes() !== partes.minutos || comprobacion.getUTCSeconds() !== partes.segundos) return null;

  // Consultar el desfase a ambos lados del día permite detectar horas omitidas y repetidas.
  const desfases = new Set([civil - DIA_MS, civil, civil + DIA_MS].map((tiempo) =>
    tiempoCivil(partesSantiago(new Date(tiempo))) - tiempo));
  const candidatos = [...desfases].map((desfase) => new Date(civil - desfase))
    .filter((fecha) => tiempoCivil(partesSantiago(fecha)) === civil);
  return candidatos.length === 1 ? candidatos[0] : null;
}

/** La entrada del usuario es hora de Santiago; el resultado es un instante que se envía en UTC. */
export function fechaHoraMp(texto: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(texto.trim());
  if (!m) return null;
  const [, anio, mes, dia, horas, minutos] = m.map(Number);
  return resolverHoraSantiago({ anio, mes, dia, horas, minutos, segundos: 0 });
}

/** Respeta la zona explícita de la API y la hora chilena de los timestamps antiguos sin zona. */
export function instanteMp(valor: ValorFecha): Date | null {
  if (valor == null || valor === '') return null;
  if (typeof valor === 'string' && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(valor)) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/.exec(valor);
    if (!m) return null;
    const [, anio, mes, dia, horas, minutos] = m.map(Number);
    const fecha = resolverHoraSantiago({ anio, mes, dia, horas, minutos, segundos: Number(m[6] ?? 0) });
    if (fecha && m[7]) fecha.setUTCMilliseconds(Number(m[7].padEnd(3, '0').slice(0, 3)));
    return fecha;
  }
  const fecha = valor instanceof Date ? valor : new Date(valor);
  return Number.isFinite(fecha.getTime()) ? fecha : null;
}

function partesMp(valor: ValorFecha): PartesFecha | null {
  const fecha = instanteMp(valor);
  return fecha ? partesSantiago(fecha) : null;
}

function textoHora(partes: PartesFecha, segundos: boolean): string {
  return `${dos(partes.horas)}:${dos(partes.minutos)}${segundos ? `:${dos(partes.segundos)}` : ''}`;
}

export function horaLocalMp(valor: ValorFecha, segundos = false): string {
  const partes = partesMp(valor);
  return partes ? textoHora(partes, segundos) : '—';
}

export function fechaCortaMp(valor: ValorFecha): string {
  const partes = partesMp(valor);
  return partes ? `${dos(partes.dia)}/${dos(partes.mes)}/${partes.anio}` : '—';
}

export function fechaHoraLocalMp(valor: ValorFecha, segundos = false): string {
  const partes = partesMp(valor);
  return partes ? `${dos(partes.dia)}/${dos(partes.mes)}/${partes.anio} ${textoHora(partes, segundos)}` : '—';
}

export function fechaParaCampoMp(valor: ValorFecha): string {
  const partes = partesMp(valor);
  return partes ? `${partes.anio}-${dos(partes.mes)}-${dos(partes.dia)} ${textoHora(partes, false)}` : '';
}

/** Los calendarios de reportes representan días civiles de Santiago mediante medianoche UTC. */
export function fechaCalendarioMp(ahora = new Date()): Date {
  const { anio, mes, dia } = partesSantiago(ahora);
  return new Date(Date.UTC(anio, mes - 1, dia));
}

export function fechaIsoMp(fecha: Date): string {
  return `${fecha.getUTCFullYear()}-${dos(fecha.getUTCMonth() + 1)}-${dos(fecha.getUTCDate())}`;
}

export function inicioSemanaMp(fecha: Date): Date {
  return new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate() - (fecha.getUTCDay() + 6) % 7));
}

/** ISO 8601: el jueves determina el año de la semana. UTC evita saltos por horario de verano. */
export function semanaIsoMp(fecha: Date): string {
  const jueves = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()));
  jueves.setUTCDate(jueves.getUTCDate() + 4 - (jueves.getUTCDay() || 7));
  const anio = jueves.getUTCFullYear();
  const inicio = Date.UTC(anio, 0, 1);
  const semana = Math.ceil(((jueves.getTime() - inicio) / 86400000 + 1) / 7);
  return `${anio}-W${String(semana).padStart(2, '0')}`;
}
