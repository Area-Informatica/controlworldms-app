import { eficienciaMp, estadoConcentracionMp, estadoEquipoMp, fechaHoraMp, filtrarEquiposMp, valorMp } from '@/lib/monitoreo-mp';
import type { EquipoMp } from '@/types';

test('convierte unidades sin confundir ausencia de datos con cero', () => {
  expect(valorMp(null, 'mg/m³')).toBe('—');
  expect(valorMp(0, 'mg/m³')).toBe('0,00');
  expect(valorMp(1250, 'mg/m³')).toBe('1,25');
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

test('busca por centro, nombre, identificador y ubicación sin distinguir tildes', () => {
  const equipos = [{ nombre: 'Estación Norte', centro_costo: 'CC-123', device_id: 'MP-1', ubicacion: 'Faena' }] as EquipoMp[];
  expect(filtrarEquiposMp(equipos, 'estacion')).toHaveLength(1);
  expect(filtrarEquiposMp(equipos, 'cc-123')).toHaveLength(1);
  expect(filtrarEquiposMp(equipos, 'otro')).toHaveLength(0);
});

test('el rango manual acepta fechas locales válidas sin corregir fechas inexistentes', () => {
  expect(fechaHoraMp('2026-12-16 08:30')?.getHours()).toBe(8);
  expect(fechaHoraMp('2026-02-30 08:30')).toBeNull();
  expect(fechaHoraMp('16/12/2026')).toBeNull();
});
