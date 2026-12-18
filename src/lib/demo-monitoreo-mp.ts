import { eficienciaMp, fechaCortaMp, fechaHoraMp, fechaIsoMp, horaLocalMp, instanteMp } from '@/lib/monitoreo-mp';
import type { EquipoMp, LecturaMp } from '@/types';

type Consulta = Record<string, string | number | null | undefined>;
const MINUTO = 60000;
const LINEA_BASE = 12;
const HORAS: Record<string, number> = { '1h': 1, '6h': 6, '24h': 24, '7d': 168 };

function concentracion(device: string, minuto: number): number {
  const fase = Array.from(device).reduce((total, letra) => total + letra.charCodeAt(0), 0);
  return 1330 + 360 * Math.sin((minuto + fase) / 27)
    + 220 * Math.cos((minuto - fase) / 9) + 330 * Math.sin((minuto + fase) / 193);
}

function lectura(device: string, tiempo: number): LecturaMp {
  const pm = concentracion(device, tiempo / MINUTO);
  return {
    sensor_timestamp: new Date(tiempo).toISOString(),
    pm1: Math.round(pm * 0.18),
    pm25: Math.round(pm * 0.35),
    pm4: Math.round(pm * 0.54),
    pm10: Math.round(pm),
    tsp_average: Math.round(pm * 1.28),
  };
}

function promedio(valores: (number | null | undefined)[]): number | null {
  const presentes = valores.filter((valor) => valor != null);
  return presentes.length ? presentes.reduce((total, valor) => total + valor, 0) / presentes.length : null;
}

function serie(device: string, desde: number, hasta: number) {
  const esperados = Math.max(0, Math.floor((hasta - desde) / MINUTO));
  const paso = Math.max(1, Math.ceil(esperados / 96)) * MINUTO;
  const cantidad = hasta < desde ? 0 : 1 + Math.floor((hasta - desde) / paso);
  const inicio = hasta - (cantidad - 1) * paso;
  const bloques = Array.from({ length: cantidad }, (_, i) => {
    const tiempo = inicio + i * paso;
    return { tiempo, active: i === cantidad - 1 || Math.floor(tiempo / (9 * MINUTO)) % 14 !== 0 };
  });
  const historial = bloques.filter((bloque) => bloque.active).map((bloque) => lectura(device, bloque.tiempo));
  const proporcion = bloques.length ? historial.length / bloques.length : 0;
  const activos = Math.round(esperados * proporcion);
  return {
    historial,
    promedios: {
      pm1: promedio(historial.map((punto) => punto.pm1)),
      pm25: promedio(historial.map((punto) => punto.pm25)),
      pm4: promedio(historial.map((punto) => punto.pm4)),
      pm10: promedio(historial.map((punto) => punto.pm10)),
      tsp_average: promedio(historial.map((punto) => punto.tsp_average)),
      count: activos || historial.length,
    },
    disponibilidad: {
      uptime_percent: Math.round(proporcion * 1000) / 10,
      active_minutes: activos,
      expected_minutes: esperados,
      blocks: bloques.map((bloque) => ({ active: bloque.active, label: `${fechaCortaMp(bloque.tiempo).slice(0, 5)} ${horaLocalMp(bloque.tiempo)}` })),
      from: new Date(desde).toISOString(),
      to: new Date(hasta).toISOString(),
    },
  };
}

function datosTurno(device: string, desde: Date, hasta: Date, ahora: number, maxMinutos: number) {
  const datos = serie(device, desde.getTime(), Math.min(hasta.getTime(), ahora));
  const ug = datos.promedios.pm10;
  const maximo = datos.historial.reduce<number | null>(
    (max, punto) => punto.pm10 == null ? max : Math.max(max ?? 0, punto.pm10),
    null,
  );
  const esperados = Math.min(maxMinutos, datos.disponibilidad.expected_minutes);
  const activos = Math.min(esperados, datos.disponibilidad.active_minutes);
  return {
    pm10_mg: ug == null ? null : ug / 1000,
    max_mg: maximo == null ? null : maximo / 1000,
    mit_pct: eficienciaMp(ug, LINEA_BASE),
    uptime_pct: esperados ? Math.round(activos / esperados * 1000) / 10 : null,
    active_minutes: activos,
    expected_minutes: esperados,
    count: datos.promedios.count,
  };
}

function horaDia(fecha: Date, hora: '00' | '08' | '20'): Date {
  const dia = fechaIsoMp(fecha);
  const instante = fechaHoraMp(`${dia} ${hora}:00`) ?? (hora === '00' ? fechaHoraMp(`${dia} 01:00`) : null);
  if (!instante) throw new Error('No se pudo calcular el turno de demostración.');
  return instante;
}

function reporte(device: string, inicio: Date, semanal: boolean, ahora: number) {
  const anio = inicio.getUTCFullYear();
  const mes = inicio.getUTCMonth();
  const dias = Array.from({ length: semanal ? 7 : new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate() }, (_, i) => {
    const fecha = new Date(Date.UTC(anio, mes, inicio.getUTCDate() + i));
    const siguiente = new Date(Date.UTC(anio, mes, inicio.getUTCDate() + i + 1));
    const fechaDia = { fecha: fechaIsoMp(fecha), label: fecha.toLocaleDateString('es-CL', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }) };
    const manana = horaDia(fecha, '08');
    const tarde = horaDia(fecha, '20');
    const diaCompleto = datosTurno(device, horaDia(fecha, '00'), horaDia(siguiente, '00'), ahora, 1440);
    return {
      ...fechaDia,
      dia: semanal ? datosTurno(device, manana, tarde, ahora, 720) : undefined,
      noche: semanal ? datosTurno(device, tarde, horaDia(siguiente, '08'), ahora, 720) : undefined,
      conc_mg: diaCompleto.pm10_mg,
      conc_max_mg: diaCompleto.max_mg,
      mit_pct: diaCompleto.mit_pct,
      uptime_pct: diaCompleto.uptime_pct,
      active_minutes: diaCompleto.active_minutes,
      expected_minutes: diaCompleto.expected_minutes,
      count: diaCompleto.count,
    };
  });

  const sumarMinutos = (campo: 'active_minutes' | 'expected_minutes', turno?: 'dia' | 'noche') => (
    dias.reduce((total, dia) => total + ((turno ? dia[turno] : dia)?.[campo] ?? 0), 0)
  );
  const activosDia = sumarMinutos('active_minutes', 'dia');
  const activosNoche = sumarMinutos('active_minutes', 'noche');
  const esperadosDia = sumarMinutos('expected_minutes', 'dia');
  const esperadosNoche = sumarMinutos('expected_minutes', 'noche');
  const activosTotal = semanal ? activosDia + activosNoche : sumarMinutos('active_minutes');
  const esperadosTotal = semanal ? esperadosDia + esperadosNoche : sumarMinutos('expected_minutes');
  const disponibilidad = (activos: number, esperados: number) => esperados ? Math.round(activos / esperados * 1000) / 10 : null;

  return {
    dias,
    resumen: {
      linea_base_mg: LINEA_BASE,
      conc_prom_mg: promedio(dias.map((dia) => dia.conc_mg)),
      mit_promedio: promedio(dias.map((dia) => dia.mit_pct)),
      uptime_total_pct: disponibilidad(activosTotal, esperadosTotal),
      active_minutes_total: activosTotal,
      expected_minutes_total: esperadosTotal,
      conc_dia_mg: promedio(dias.map((dia) => dia.dia?.pm10_mg)),
      conc_noche_mg: promedio(dias.map((dia) => dia.noche?.pm10_mg)),
      mit_dia_pct: promedio(dias.map((dia) => dia.dia?.mit_pct)),
      mit_noche_pct: promedio(dias.map((dia) => dia.noche?.mit_pct)),
      uptime_dia_pct: disponibilidad(activosDia, esperadosDia),
      uptime_noche_pct: disponibilidad(activosNoche, esperadosNoche),
      active_minutes_dia: activosDia,
      active_minutes_noche: activosNoche,
      expected_minutes_dia: esperadosDia,
      expected_minutes_noche: esperadosNoche,
    },
  };
}

function equipoDemo(equipo: EquipoMp, ahora: number): EquipoMp {
  return {
    ...equipo,
    linea_base: LINEA_BASE,
    ultima_lectura: lectura(equipo.device_id, ahora),
  };
}

/** Sustituye telemetría después de una lectura autorizada de la API local. */
export function mostrarLecturasDemo<T>(ruta: string, consulta: Consulta, respuesta: T, ahora = Date.now()): T {
  const minutoActual = Math.floor(ahora / MINUTO) * MINUTO;
  if (ruta === '/mp/equipos') {
    const datos = respuesta as { equipos: EquipoMp[] };
    return { ...datos, equipos: datos.equipos.map((equipo) => equipoDemo(equipo, minutoActual)) } as T;
  }

  const equipo = /^\/mp\/equipos\/([^/]+)(?:\/([^/]+))?$/.exec(ruta);
  if (!equipo) return respuesta;
  const device = decodeURIComponent(equipo[1]);
  switch (equipo[2]) {
    case undefined: {
      const datos = respuesta as { equipo: EquipoMp; lecturas: LecturaMp[] };
      const lecturas = Array.from({ length: 20 }, (_, i) => lectura(device, minutoActual - i * MINUTO));
      return { ...datos, equipo: equipoDemo(datos.equipo, minutoActual), lecturas } as T;
    }
    case 'resumen':
    case 'availability': {
      const rango = String(consulta.range ?? (equipo[2] === 'availability' ? '24h' : '1h'));
      const desde = instanteMp(consulta.from)?.getTime() ?? minutoActual - (HORAS[rango] ?? 1) * 60 * MINUTO;
      const hasta = Math.min(instanteMp(consulta.to)?.getTime() ?? minutoActual, minutoActual);
      const resumen = serie(device, desde, hasta);
      return (equipo[2] === 'availability' ? resumen.disponibilidad : resumen) as T;
    }
    case 'historico-total':
      return serie(device, minutoActual - 168 * 60 * MINUTO, minutoActual).promedios as T;
    case 'weekly-report':
    case 'monthly-report': {
      const semanal = equipo[2] === 'weekly-report';
      const inicio = new Date(`${semanal ? consulta.week_start : `${consulta.month}-01`}T00:00:00Z`);
      return Number.isFinite(inicio.getTime()) ? reporte(device, inicio, semanal, minutoActual) as T : respuesta;
    }
    default:
      return respuesta;
  }
}
