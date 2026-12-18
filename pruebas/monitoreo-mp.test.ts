import { mostrarLecturasDemo } from '@/lib/demo-monitoreo-mp';
import { eficienciaMp, estadoConcentracionMp, estadoEquipoMp, fechaCalendarioMp, fechaHoraLocalMp, fechaHoraMp, fechaIsoMp, fechaParaCampoMp, filtrarEquiposMp, horaLocalMp, inicioSemanaMp, instanteMp, lecturaAtrasadaMp, mgEnUnidadMp, semanaIsoMp, valorMp } from '@/lib/monitoreo-mp';
import type { EquipoMp, LecturaMp } from '@/types';

test('convierte unidades sin confundir ausencia de datos con cero', () => {
  expect(valorMp(null, 'mg/m³')).toBe('—');
  expect(valorMp(0, 'mg/m³')).toBe('0,00');
  expect(valorMp(1250, 'mg/m³')).toBe('1,25');
  expect(mgEnUnidadMp(null, 'µg/m³')).toBeNull();
  expect(mgEnUnidadMp(0, 'µg/m³')).toBe(0);
  expect(mgEnUnidadMp(1.25, 'µg/m³')).toBe(1250);
  expect(mgEnUnidadMp(1.25, 'mg/m³')).toBe(1.25);
});

test('calcula eficiencia acotada y distingue ausencia de medición', () => {
  expect(eficienciaMp(1000, 2)).toBe(50);
  expect(eficienciaMp(4000, 2)).toBe(0);
  expect(eficienciaMp(null, 2)).toBeNull();
  expect(eficienciaMp(0, 0)).toBe(0);
});

test('los umbrales se aplican solo a la partícula de referencia', () => {
  expect(estadoConcentracionMp(null, true, 10)).toBe('Sin dato');
  expect(estadoConcentracionMp(2000, false, 10)).toBe('Referencia');
  expect(estadoConcentracionMp(1000, true, 10)).toBe('Normal');
  expect(estadoConcentracionMp(1800, true, 10)).toBe('En límite');
  expect(estadoConcentracionMp(2500, true, 10)).toBe('Sobre umbral');
});

test('clasifica el estado según la fecha de la última lectura', () => {
  const ahora = Date.parse('2026-12-16T12:00:00Z');
  expect(estadoEquipoMp('2026-12-16T11:50:00Z', ahora)).toBe('En línea');
  expect(estadoEquipoMp('2026-12-16T11:45:00Z', ahora)).toBe('Desactualizado');
  expect(estadoEquipoMp('2026-12-16T10:59:00Z', ahora)).toBe('Sin conexión');
  expect(estadoEquipoMp(null, ahora)).toBe('Sin conexión');
});

test('la advertencia identifica únicamente lecturas de hace más de una hora', () => {
  const ahora = Date.parse('2026-12-16T12:00:00Z');
  expect(lecturaAtrasadaMp('2026-12-16T11:00:00Z', ahora)).toBe(false);
  expect(lecturaAtrasadaMp('2026-12-16T10:59:59Z', ahora)).toBe(true);
  expect(lecturaAtrasadaMp('2026-12-16 07:59:59', ahora)).toBe(true);
  expect(lecturaAtrasadaMp('2026-12-16T14:00:00Z', ahora)).toBe(false);
  expect(lecturaAtrasadaMp(null, ahora)).toBe(false);
  expect(lecturaAtrasadaMp('fecha inválida', ahora)).toBe(false);
});

test('busca por centro, nombre, identificador y ubicación sin distinguir tildes', () => {
  const equipos = [{ nombre: 'Estación Norte', centro_costo: 'CC-123', device_id: 'MP-1', ubicacion: 'Faena' }] as EquipoMp[];
  expect(filtrarEquiposMp(equipos, 'estacion')).toHaveLength(1);
  expect(filtrarEquiposMp(equipos, 'cc-123')).toHaveLength(1);
  expect(filtrarEquiposMp(equipos, 'otro')).toHaveLength(0);
});

test('el rango manual acepta fechas válidas de Santiago sin corregir fechas inexistentes', () => {
  expect(fechaHoraMp('2026-12-16 08:30')?.toISOString()).toBe('2026-12-16T11:30:00.000Z');
  expect(fechaHoraMp('2026-02-30 08:30')).toBeNull();
  expect(fechaHoraMp('16/12/2026')).toBeNull();
  expect(fechaHoraMp('2026-12-16 24:00')).toBeNull();
});

test.each([
  ['2026-12-18', '11', '-03:00'],
  ['2026-07-18', '12', '-04:00'],
])('el rango de %s coincide con el contrato de historia, promedios y disponibilidad del servidor', (dia, horaUtc, offset) => {
  const desde = fechaHoraMp(`${dia} 08:00`)!;
  const hasta = fechaHoraMp(`${dia} 08:04`)!;
  expect(desde.toISOString()).toBe(`${dia}T${horaUtc}:00:00.000Z`);
  expect(hasta.toISOString()).toBe(`${dia}T${horaUtc}:04:00.000Z`);
  expect(hasta.getTime() - desde.getTime()).toBe(4 * 60000);
  expect(fechaParaCampoMp(desde.toISOString())).toBe(`${dia} 08:00`);
  expect(fechaParaCampoMp(`${dia}T08:00:00${offset}`)).toBe(`${dia} 08:00`);
  expect(fechaParaCampoMp(`${dia} 08:00:00`)).toBe(`${dia} 08:00`);
});

test('distingue las horas omitidas y repetidas en los cambios de horario chilenos', () => {
  expect(fechaHoraMp('2026-09-06 00:30')).toBeNull();
  expect(fechaHoraMp('2026-04-04 23:30')).toBeNull();
  const antesVerano = fechaHoraMp('2026-09-05 23:30')!;
  const despuesVerano = fechaHoraMp('2026-09-06 01:30')!;
  expect(despuesVerano.getTime() - antesVerano.getTime()).toBe(60 * 60000);
  const antesInvierno = fechaHoraMp('2026-04-04 22:30')!;
  const despuesInvierno = fechaHoraMp('2026-04-05 00:30')!;
  expect(despuesInvierno.getTime() - antesInvierno.getTime()).toBe(180 * 60000);
  expect(fechaHoraLocalMp('2026-09-06T03:59:00Z')).toBe('05/09/2026 23:59');
  expect(fechaHoraLocalMp('2026-09-06T04:00:00Z')).toBe('06/09/2026 01:00');
  expect(horaLocalMp('2026-04-05T02:30:00Z')).toBe('23:30');
  expect(horaLocalMp('2026-04-05T03:30:00Z')).toBe('23:30');
  expect(instanteMp('2026-04-04T23:30:00-03:00')?.toISOString()).toBe('2026-04-05T02:30:00.000Z');
  expect(instanteMp('2026-04-04T23:30:00-04:00')?.toISOString()).toBe('2026-04-05T03:30:00.000Z');
});

test('las fechas de los reportes siguen el día calendario de Santiago al cruzar medianoche UTC', () => {
  const fecha = fechaCalendarioMp(new Date('2026-12-01T01:30:00Z'));
  expect(fechaIsoMp(fecha)).toBe('2026-11-30');
  expect(fechaIsoMp(inicioSemanaMp(fecha))).toBe('2026-11-30');
  expect(semanaIsoMp(fecha)).toBe('2026-W49');
  expect(fechaIsoMp(fechaCalendarioMp(new Date('2026-12-01T03:00:00Z')))).toBe('2026-12-01');
});

test('los ejemplos conservan el equipo y los permisos entregados por Laravel', () => {
  const ahora = Date.parse('2026-12-17T13:10:00Z');
  const equipo = { device_id: 'MP-1', ultima_lectura: null, linea_base: 61.5 } as EquipoMp;
  const permisos = { ver_camara: false };
  const detalle = { equipo, capacidades: permisos, lecturas: [] as LecturaMp[] };
  const demo = mostrarLecturasDemo('/mp/equipos/MP-1', {}, detalle, ahora);
  const listado = mostrarLecturasDemo('/mp/equipos', {}, { equipos: [equipo] }, ahora);

  expect(demo.capacidades).toBe(permisos);
  expect(demo.lecturas).toHaveLength(20);
  expect(listado.equipos).toEqual([demo.equipo]);
  expect(demo.equipo.ultima_lectura).toEqual(demo.lecturas[0]);
  expect(equipo.ultima_lectura).toBeNull();
});

test('los ejemplos llenan los gráficos y respetan los rangos seleccionados', () => {
  const consulta = { from: '2026-12-16T12:00:00Z', to: '2026-12-16T13:00:00Z' };
  const ahora = Date.parse('2026-12-17T13:10:00Z');
  const resumen = mostrarLecturasDemo('/mp/equipos/MP-1/resumen', consulta, { historial: [] as LecturaMp[] }, ahora);
  const fechas = resumen.historial.map((punto) => Date.parse(punto.sensor_timestamp ?? ''));
  expect(fechas.length).toBeGreaterThan(1);
  expect(Math.min(...fechas)).toBeGreaterThanOrEqual(Date.parse(consulta.from));
  expect(Math.max(...fechas)).toBeLessThanOrEqual(Date.parse(consulta.to));

  const mensual = mostrarLecturasDemo('/mp/equipos/MP-1/monthly-report', { month: '2026-12' }, { dias: [] as { conc_mg: number | null }[] }, ahora);
  expect(mensual.dias).toHaveLength(31);
  expect(mensual.dias[4].conc_mg).toBeGreaterThan(0);
  expect(mensual.dias[29].conc_mg).toBeNull();
});
