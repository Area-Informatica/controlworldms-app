import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Animated, StyleSheet } from 'react-native';

import DetalleMp from '@/app/(app)/monitoreo-mp/[id]';
import MonitoreoMp from '@/app/(app)/monitoreo-mp/index';
import { Colors, Espacio } from '@/constants/theme';
import { guardarPreferenciaTema } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import * as config from '@/lib/config';
import { fechaCalendarioMp, fechaIsoMp, inicioSemanaMp } from '@/lib/monitoreo-mp';
import type { EquipoMp, LecturaMp } from '@/types';

const mockEquipo = {
  id: 1, device_id: 'MP-1', nombre: 'Equipo Norte', ubicacion: 'Patio', centro_costo: 'CC-A',
  faena: 'Faena Norte', numero_serie: 'SN-01',
  lat: null, lng: null, particula_medida: 'pm10', parametros_visibles: ['pm10'], linea_base: 10,
  alertas_activas: true, alertas_umbral_pct: 80, ultima_lectura: { sensor_timestamp: '2026-12-16T12:00:00Z', pm1: null, pm25: null, pm4: null, pm10: 1000, tsp_average: null },
  observaciones_count: 0, ultima_observacion: null,
} satisfies EquipoMp;
const alertaHistorica = {
  id: 1,
  hora_inicio: '2026-12-16T12:00:00Z',
  hora_fin: '2026-12-16T13:00:00Z',
  sent_at: '2026-12-16T13:05:00Z',
  eficiencia_pct: 55,
  umbral_pct: 80,
  prom_mg: 4.5,
  prom_ug: 4500,
  max_mg: 6.1,
  max_at: '2026-12-16T12:47:00Z',
  lecturas_count: 60,
  destinatarios_count: 1,
};
let mockAlertas: (typeof alertaHistorica)[] = [];
let mockEnLinea = true;
let mockId: string | undefined = 'MP-1';
let mockRoles: string[] = ['MEL'];
let mockEnfocada = true;
let mockHistorial: LecturaMp[] = [mockEquipo.ultima_lectura];
let mockEquipoActual: EquipoMp = mockEquipo;
let mockRangos: Record<string, { pm10: number | null; disponibilidad: number }> = {};
let mockCargaRangos: Record<string, 'inicial' | 'cargando' | 'error'> = {};
let mockArrastreGrafico: { activeOffsetX: number[]; failOffsetY: number[]; onActivate: (evento: { x: number }) => void; onUpdate: (evento: { x: number; numberOfPointers: number }) => void };
const mockConsultar = jest.fn();
const mockOpcionesPantalla = jest.fn();
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  GestureHandlerRootView: ({ children }: { children: unknown }) => children,
  usePanGesture: (gesto: typeof mockArrastreGrafico) => { mockArrastreGrafico = gesto; return gesto; },
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  Stack: { Screen: ({ options }: { options: unknown }) => { mockOpcionesPantalla(options); return null; } },
  useLocalSearchParams: () => ({ id: mockId }),
  useIsFocused: () => mockEnfocada,
  useFocusEffect: () => {},
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('@/components/monitoreo-mp/camara', () => ({ CamaraMp: () => null }));
jest.mock('@/components/monitoreo-mp/mapa', () => ({ MapaMp: ({ seleccionar, ampliar }: { seleccionar: (id: string) => void; ampliar?: () => void }) => {
  const React = require('react');
  const { Pressable, Text } = require('react-native');
  return React.createElement(React.Fragment, null,
    React.createElement(Pressable, { accessibilityRole: 'button', accessibilityLabel: 'Marcador Equipo Norte', onPress: () => seleccionar('MP-1') }, React.createElement(Text, null, 'Mapa de equipos')),
    ampliar ? React.createElement(Pressable, { accessibilityRole: 'button', accessibilityLabel: 'Pantalla completa', onPress: ampliar }, React.createElement(Text, null, 'Pantalla completa')) : null,
  );
} }));
jest.mock('@/components/monitoreo-mp/sala-control', () => ({ SalaControlMp: ({ salir, unidad, cambiarUnidad, horizontal, cambiarOrientacion }: { salir: () => void; unidad: string; cambiarUnidad: () => void; horizontal: boolean; cambiarOrientacion: () => void }) => {
  const React = require('react');
  const { Pressable, Text } = require('react-native');
  return React.createElement(React.Fragment, null,
    React.createElement(Pressable, { accessibilityRole: 'button', accessibilityLabel: 'Salir de sala', onPress: salir }, React.createElement(Text, null, 'Consola de sala de control')),
    React.createElement(Pressable, { accessibilityRole: 'button', accessibilityLabel: horizontal ? 'Cambiar a vista vertical' : 'Cambiar a vista horizontal', onPress: cambiarOrientacion }),
    React.createElement(Pressable, { accessibilityRole: 'button', accessibilityLabel: `Unidad de sala: ${unidad}`, onPress: cambiarUnidad }));
} }));
jest.mock('@/lib/api', () => ({ api: jest.fn(async () => ({ data: {} })) }));
jest.mock('@/lib/sesion', () => ({ useSesion: () => ({ usuario: { roles: mockRoles } }) }));
jest.mock('@/hooks/use-consulta-mp', () => ({
  useConsultaMp: (ruta: string, consulta?: unknown) => {
    mockConsultar(ruta, consulta);
    const rangoSolicitado = (consulta as { range?: string } | undefined)?.range ?? '';
    const rango = mockRangos[rangoSolicitado];
    const fase = ruta.endsWith('/resumen') ? mockCargaRangos[rangoSolicitado] : undefined;
    const datos = ruta === '/mp/equipos' ? { equipos: [mockEquipoActual], puede_crear: true }
      : ruta.endsWith('/resumen') ? { historial: mockHistorial, promedios: { pm10: rango ? rango.pm10 : 1000, pm25: 500, count: 1 }, disponibilidad: { uptime_percent: rango?.disponibilidad ?? 90, active_minutes: 54, expected_minutes: 60, blocks: [{ active: true, label: '08:00' }, { active: false, label: '09:00' }] } }
        : ruta.endsWith('/historico-total') ? { pm10: 1000 }
          : ruta.endsWith('/availability') ? { uptime_percent: 50, active_minutes: 720, expected_minutes: 1440, blocks: [{ active: true, label: '08:00' }, { active: false, label: '20:00' }] }
            : ruta.endsWith('/observaciones') ? { data: mockEquipoActual.ultima_observacion ? [mockEquipoActual.ultima_observacion] : [], page: 1, has_more: false }
              : ruta.endsWith('/alertas') ? {
                equipo: { particula_label: 'PM10', linea_base_mg: 10 },
                destinatarios: [{ id: 1, name: 'Persona de prueba', email: 'alertas@example.test' }],
                alertas: mockAlertas,
              }
                : ruta.endsWith('/weekly-report') ? { semana: { inicio: '2026-12-14', fin: '2026-12-20' }, resumen: { conc_dia_mg: 1.25 }, dias: [
                  { fecha: '2026-12-14', label: 'Lun 14/12', dia: { pm10_mg: 1, mit_pct: 90, uptime_pct: 90, count: 648 }, noche: { pm10_mg: 2, mit_pct: 80, uptime_pct: 80, count: 576 } },
                  { fecha: '2026-12-15', label: 'Mar 15/12', dia: { pm10_mg: 1.5, mit_pct: 85, uptime_pct: 100, count: 720 }, noche: { pm10_mg: 3, mit_pct: 70, uptime_pct: 50, count: 360 } },
                ] }
                  : ruta.endsWith('/monthly-report') ? { mes: { nombre: 'Diciembre', anio: 2026 }, resumen: {}, dias: [
                    { fecha: '2026-12-01', label: 'Mar 01/12', conc_mg: 0.5, conc_max_mg: 1.25, mit_pct: 95, uptime_pct: 85 },
                    { fecha: '2026-12-02', label: 'Mié 02/12', conc_mg: 2, mit_pct: 80, uptime_pct: 90 },
                  ] }
              : { equipo: mockEquipo, lecturas: [mockEquipo.ultima_lectura], capacidades: { gestionar: true, linea_base: true, ver_camara: false, gestionar_camara: true } };
    return { datos: mockEnLinea && !fase ? datos : null, error: fase === 'error' ? 'No se pudo consultar el rango.' : null, cargando: fase === 'cargando', enLinea: mockEnLinea, cargar: jest.fn() };
  },
}));

beforeEach(() => { mockAlertas = []; mockEquipoActual = mockEquipo; mockRangos = {}; mockCargaRangos = {}; mockHistorial = [mockEquipo.ultima_lectura]; mockEnLinea = true; mockId = 'MP-1'; mockEnfocada = true; mockRoles = ['MEL']; jest.clearAllMocks(); });

test('el listado abre el resumen y el detalle del equipo autorizado', async () => {
  const tablero = await render(<MonitoreoMp />);
  expect(screen.getByText('Equipo Norte')).toBeTruthy();
  expect(screen.getByText('Mapa de equipos')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Ver detalle' })).toBeNull();
  expect(screen.getByText('Promedio 1 h · µg/m³')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Nuevo equipo' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
  expect(screen.getByText('PM10 promedio')).toBeTruthy();
  expect(screen.getByRole('adjustable', { name: 'Gráfico de concentración' })).toBeTruthy();
  expect(screen.getByLabelText('Disponibilidad, 90%')).toBeTruthy();
  expect(screen.queryByRole('image', { name: /^Disponibilidad,/ })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Historial de alertas' }));
  expect(screen.getByText('No hay alertas registradas.')).toBeTruthy();
  expect(screen.queryByText('PM10 promedio')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Volver al resumen' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Ver detalle' }));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/monitoreo-mp/[id]', params: { id: 'MP-1' } });
  mockEnfocada = false;
  await tablero.rerender(<MonitoreoMp />);
  expect(screen.queryByRole('header', { name: 'Resumen del equipo' })).toBeNull();
  mockEnfocada = true;
  await tablero.rerender(<MonitoreoMp />);
  expect(screen.getByRole('header', { name: 'Resumen del equipo' })).toBeTruthy();
});

test('el resumen prioriza la partícula configurada y actualiza concentración, eficiencia y disponibilidad según el rango', async () => {
  mockEquipoActual = { ...mockEquipo, parametros_visibles: ['pm10', 'pm25', 'pm1'] };
  mockRangos = { '1h': { pm10: 1000, disponibilidad: 90 }, '6h': { pm10: 2000, disponibilidad: 75 }, '24h': { pm10: 3000, disponibilidad: 50 } };
  mockHistorial = [mockEquipo.ultima_lectura, { ...mockEquipo.ultima_lectura, pm10: 2000, sensor_timestamp: '2026-12-16T12:01:00Z' }];
  await render(<MonitoreoMp />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
  expect(screen.getByRole('button', { name: '1 h', selected: true })).toBeTruthy();
  expect(screen.getByTestId('umbral-pm10')).toBeTruthy();
  expect(screen.getByTestId('curva-eficiencia-mp')).toBeTruthy();
  expect(screen.queryByText(/PM2\.5|PM1\b/)).toBeNull();

  await fireEvent(screen.getByTestId('area-grafico-mp'), 'layout', { nativeEvent: { layout: { width: 240, height: 140 } } });
  await act(() => mockArrastreGrafico.onActivate({ x: 0 }));
  expect(screen.getByText('Eficiencia: 90%')).toBeTruthy();
  await act(() => mockArrastreGrafico.onUpdate({ x: 240, numberOfPointers: 1 }));
  expect(screen.getByText('Eficiencia: 80%')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: '6 h' }));
  expect(mockConsultar).toHaveBeenCalledWith('/mp/equipos/MP-1/resumen', { range: '6h' });
  expect(screen.getByText('80%')).toBeTruthy();
  expect(screen.getByLabelText('Disponibilidad, 75%')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: '24 h' }));
  expect(mockConsultar).toHaveBeenCalledWith('/mp/equipos/MP-1/resumen', { range: '24h' });
  expect(screen.getByText('70%')).toBeTruthy();
  expect(screen.getByLabelText('Disponibilidad, 50%')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Historial de alertas' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Volver al resumen' }));
  expect(screen.getByRole('button', { name: '24 h', selected: true })).toBeTruthy();
});

test('el resumen conserva el margen del contenido y reserva el borde del panel para el indicador', async () => {
  await render(<MonitoreoMp />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
  const panel = screen.getByTestId('panel-mp');
  const contenido = within(panel).getByTestId('contenido-panel-mp');
  const pista = () => within(panel).getByTestId('indicador-desplazamiento', { includeHiddenElements: true });

  expect(panel).toHaveStyle({ paddingLeft: 0, paddingRight: 0 });
  expect(StyleSheet.flatten(contenido.props.contentContainerStyle)).toMatchObject({ paddingHorizontal: Espacio.lg });
  expect(pista()).toHaveStyle({ right: 2, opacity: 0 });
  await fireEvent(contenido, 'layout', { nativeEvent: { layout: { width: 360, height: 500 } } });
  await fireEvent(contenido, 'contentSizeChange', 360, 480);
  expect(pista()).toHaveStyle({ opacity: 0 });
  await fireEvent(contenido, 'contentSizeChange', 360, 600);
  expect(pista()).toHaveStyle({ right: 2, opacity: 1 });
});

test('el cursor y el detalle siguen el arrastre del gráfico y se cierran al tocar fuera', async () => {
  mockHistorial = [mockEquipo.ultima_lectura,
    { ...mockEquipo.ultima_lectura, pm10: 2000, sensor_timestamp: '2026-12-16T12:01:00Z' },
    { ...mockEquipo.ultima_lectura, pm10: 3000, sensor_timestamp: '2026-12-16T12:02:00Z' }];
  await render(<MonitoreoMp />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
  const grafico = screen.getByTestId('area-grafico-mp');
  const seleccion = screen.getByRole('adjustable', { name: 'Gráfico de concentración' });
  await fireEvent(grafico, 'layout', { nativeEvent: { layout: { width: 240, height: 140 } } });

  await fireEvent.press(seleccion, { nativeEvent: { locationX: 0 } });
  expect(screen.getByText('Eficiencia: 90%')).toBeTruthy();
  expect(screen.getByTestId('cursor-seleccion-mp')).toHaveStyle({ left: '0%' });
  await fireEvent(screen.getByLabelText('Disponibilidad, 90%'), 'touchStart', { nativeEvent: {} });
  expect(screen.queryByText('Eficiencia: 90%')).toBeNull();
  expect(screen.queryByTestId('cursor-seleccion-mp')).toBeNull();

  await fireEvent.press(seleccion, { nativeEvent: { locationX: 240 } });
  expect(screen.getByText('Eficiencia: 70%')).toBeTruthy();
  expect(screen.getByTestId('cursor-seleccion-mp')).toHaveStyle({ left: '100%' });
  const stopPropagation = jest.fn();
  await fireEvent(grafico, 'touchStart', { nativeEvent: {}, stopPropagation });
  expect(stopPropagation).toHaveBeenCalled();
  expect(screen.getByText('Eficiencia: 70%')).toBeTruthy();

  await fireEvent(seleccion, 'pressIn', { nativeEvent: { locationX: 240 } });
  await fireEvent(seleccion, 'pressMove', { nativeEvent: { locationX: 120, touches: [{}] } });
  expect(screen.getByTestId('cursor-seleccion-mp')).toHaveStyle({ left: '50%' });
  expect(screen.getByText('16/12/2026 09:01:00')).toBeTruthy();
  expect(screen.getByText('Eficiencia: 80%')).toBeTruthy();
  await act(() => mockArrastreGrafico.onUpdate({ x: 0, numberOfPointers: 1 }));
  expect(screen.getByTestId('cursor-seleccion-mp')).toHaveStyle({ left: '0%' });
  expect(screen.getByText('16/12/2026 09:00:00')).toBeTruthy();
  expect(screen.getByText('Eficiencia: 90%')).toBeTruthy();
  expect(screen.queryByText('Eficiencia: 80%')).toBeNull();
  await fireEvent(screen.getByRole('header', { name: 'Resumen del equipo' }), 'touchStart', { nativeEvent: {} });
  expect(screen.queryByText(/^Eficiencia: /)).toBeNull();
  expect(screen.queryByTestId('cursor-seleccion-mp')).toBeNull();
});

test('el resumen conserva la altura de las mediciones mientras espera las lecturas de otro rango', async () => {
  mockRangos = { '1h': { pm10: 1000, disponibilidad: 90 }, '6h': { pm10: 2000, disponibilidad: 75 } };
  const tablero = await render(<MonitoreoMp />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
  const mediciones = () => screen.getByTestId('mediciones-resumen-mp');
  await fireEvent(mediciones(), 'layout', { nativeEvent: { layout: { width: 328, height: 276 } } });

  mockCargaRangos['6h'] = 'inicial';
  await fireEvent.press(screen.getByRole('button', { name: '6 h' }));
  expect(mediciones()).toHaveStyle({ height: 276 });
  expect(screen.getByLabelText('Cargando lecturas del rango')).toBeTruthy();
  expect(screen.queryByText('PM10 promedio')).toBeNull();
  expect(screen.getByRole('button', { name: 'Ver detalle' })).toBeTruthy();

  mockCargaRangos['6h'] = 'cargando';
  await tablero.rerender(<MonitoreoMp />);
  expect(mediciones()).toHaveStyle({ height: 276 });
  delete mockCargaRangos['6h'];
  await tablero.rerender(<MonitoreoMp />);
  expect(StyleSheet.flatten(mediciones().props.style).height).toBeUndefined();
  expect(screen.getByLabelText('Disponibilidad, 75%')).toBeTruthy();
  await fireEvent(mediciones(), 'layout', { nativeEvent: { layout: { width: 328, height: 300 } } });

  mockCargaRangos['24h'] = 'cargando';
  await fireEvent.press(screen.getByRole('button', { name: '24 h' }));
  expect(mediciones()).toHaveStyle({ height: 300 });
  mockCargaRangos['24h'] = 'error';
  await tablero.rerender(<MonitoreoMp />);
  expect(screen.getByText('No se pudo consultar el rango.')).toBeTruthy();
  expect(screen.queryByLabelText('Cargando lecturas del rango')).toBeNull();
});

test('la última observación tiene una sola línea en el resumen y se muestra completa en Notas', async () => {
  const observacion = 'Se revisaron las condiciones del equipo.\n' + 'Detalle de la inspección y de las acciones realizadas. '.repeat(15).trim();
  mockEquipoActual = { ...mockEquipo, observaciones_count: 1, ultima_observacion: { id: 1, observacion, registrada_por: 'Operador de prueba', registrada_at: '2026-12-16T12:00:00Z' } };
  await render(<MonitoreoMp />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
  const previa = screen.getByText(observacion.replace(/\s+/g, ' '));
  expect(previa.props.numberOfLines).toBe(1);
  expect(previa.props.ellipsizeMode).toBe('tail');
  await fireEvent.press(screen.getByRole('button', { name: 'Notas (1)' }));
  const completa = screen.getByText(observacion);
  expect(completa.props.numberOfLines).toBeUndefined();
});

test('el resumen advierte al superar una hora sin lecturas y quita el aviso al recibir una lectura nueva', async () => {
  const reloj = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-16T13:00:00Z'));
  const intervalos = jest.spyOn(globalThis, 'setInterval');
  try {
    const tablero = await render(<MonitoreoMp />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
    expect(screen.queryByText(/Más de 1 h sin lecturas/)).toBeNull();

    const actualizar = intervalos.mock.calls.find(([, demora]) => demora === 60000)?.[0];
    if (typeof actualizar !== 'function') throw new Error('No se programó la actualización de la última lectura.');
    reloj.mockReturnValue(Date.parse('2026-12-16T13:00:01Z'));
    await act(() => actualizar());
    expect(screen.getByText(/Más de 1 h sin lecturas/)).toBeTruthy();
    expect(screen.getByLabelText('Disponibilidad, 90%')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '24 h' }));
    expect(screen.getByText(/Más de 1 h sin lecturas/)).toBeTruthy();

    mockEquipoActual = { ...mockEquipo, ultima_lectura: { ...mockEquipo.ultima_lectura, sensor_timestamp: '2026-12-16T13:00:00Z' } };
    await tablero.rerender(<MonitoreoMp />);
    expect(screen.queryByText(/Más de 1 h sin lecturas/)).toBeNull();
    expect(screen.getByText(/^Última lectura:/)).toBeTruthy();
  } finally {
    intervalos.mockRestore();
    reloj.mockRestore();
  }
});

test('el listado y el resumen utilizan PM2.5, su eficiencia y su umbral cuando es la partícula principal', async () => {
  mockEquipoActual = { ...mockEquipo, particula_medida: 'pm25', parametros_visibles: ['pm25', 'pm10'] };
  mockHistorial = [{ ...mockEquipo.ultima_lectura, pm25: 500 }];
  await render(<MonitoreoMp />);
  expect(screen.getByText('PM2.5 · 500,00')).toBeTruthy();
  expect(screen.queryByText(/^PM10 ·/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
  expect(screen.getByText('PM2.5 promedio')).toBeTruthy();
  expect(screen.getByText('500,00 µg/m³')).toBeTruthy();
  expect(screen.getByText('95%')).toBeTruthy();
  expect(screen.getByText(/Umbral PM2\.5:/)).toBeTruthy();
  expect(screen.getByTestId('umbral-pm25')).toBeTruthy();
  expect(screen.queryByTestId('umbral-pm10')).toBeNull();
  expect(screen.getByTestId('curva-eficiencia-mp')).toBeTruthy();
  expect(screen.queryByText(/PM10/)).toBeNull();
  await fireEvent(screen.getByTestId('area-grafico-mp'), 'layout', { nativeEvent: { layout: { width: 240, height: 140 } } });
  await act(() => mockArrastreGrafico.onActivate({ x: 0 }));
  expect(screen.getByText('PM2.5 500,00 µg/m³')).toBeTruthy();
  expect(screen.getByText('Eficiencia: 95%')).toBeTruthy();
});

test('el resumen sin lecturas de PM10 no utiliza mediciones de otras partículas', async () => {
  mockRangos = { '1h': { pm10: null, disponibilidad: 0 } };
  mockHistorial = [{ ...mockEquipo.ultima_lectura, pm10: null, pm25: 500 }];
  await render(<MonitoreoMp />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
  expect(screen.getByText('PM10 promedio')).toBeTruthy();
  expect(screen.getByText('Sin lecturas en el rango.')).toBeTruthy();
  expect(screen.queryByTestId('curva-eficiencia-mp')).toBeNull();
  expect(screen.queryByText(/100%/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Ver detalle' })).toBeTruthy();
});

test('la cabecera del resumen usa la marca en modo claro y el texto del tema en modo oscuro', async () => {
  try {
    await act(() => guardarPreferenciaTema('light'));
    await render(<MonitoreoMp />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
    expect(screen.getByRole('header', { name: 'Resumen del equipo' })).toHaveStyle({ color: Colors.light.onPrimary });
    await act(() => guardarPreferenciaTema('dark'));
    expect(screen.getByRole('header', { name: 'Resumen del equipo' })).toHaveStyle({ color: Colors.dark.text });
  } finally {
    await act(() => guardarPreferenciaTema('auto'));
  }
});

test('las vistas de monitoreo presentan las lecturas de desarrollo sin avisos de demostración', async () => {
  const demo = jest.spyOn(config, 'recursosDemoActivos').mockReturnValue(true);
  try {
    const tablero = await render(<MonitoreoMp />);
    expect(screen.queryByText(/demostración/i)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
    expect(screen.getByText('PM10 promedio')).toBeTruthy();
    expect(screen.queryByText(/demostración/i)).toBeNull();
    await tablero.unmount();

    await render(<DetalleMp />);
    expect(screen.queryByText(/demostración/i)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Informes PDF' })).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'Reporte semanal' }));
    expect(screen.queryByText(/demostración/i)).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'Reporte mensual' }));
    expect(screen.queryByText(/demostración/i)).toBeNull();
  } finally {
    demo.mockRestore();
  }
});

test('el historial permite desplegar las métricas de una alerta sin mostrar destinatarios', async () => {
  mockAlertas = [alertaHistorica];
  await render(<MonitoreoMp />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Historial de alertas' }));

  expect(screen.getByText('Alertas mostradas')).toBeTruthy();
  expect(screen.getByText('60 lecturas')).toBeTruthy();
  expect(screen.queryByText('Máximo del bloque')).toBeNull();
  expect(screen.queryByText(/destinatari|alertas@example\.test|Persona de prueba/i)).toBeNull();

  const nombre = /16\/12\/2026/;
  await fireEvent.press(screen.getByRole('button', { name: nombre, expanded: false }));
  expect(screen.getByText('Máximo del bloque')).toBeTruthy();
  expect(screen.getByText('Contexto de cálculo')).toBeTruthy();
  expect(screen.queryByText(/destinatari|alertas@example\.test|Persona de prueba/i)).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: nombre, expanded: true }));
  expect(screen.queryByText('Máximo del bloque')).toBeNull();
});

test('las notas se abren y guardan en el resumen sin salir del tablero', async () => {
  await render(<MonitoreoMp />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ver resumen' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Notas (0)' }));
  expect(screen.getByRole('header', { name: 'Notas del equipo' })).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Nueva observación'), 'Nota desde el tablero');
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar observación' }));
  await waitFor(() => expect(api).toHaveBeenCalledWith('/mp/equipos/MP-1/observaciones', { metodo: 'POST', cuerpo: { observacion: 'Nota desde el tablero' } }));
  await fireEvent.press(screen.getByRole('button', { name: 'Volver al resumen' }));
  expect(screen.queryByText('Notas del equipo')).toBeNull();
  expect(screen.getByText('PM10 promedio')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar resumen del equipo' }));
  expect(screen.getByText('Mapa de equipos')).toBeTruthy();
  expect(router.push).not.toHaveBeenCalled();
});

test('el detalle muestra mediciones y una cabecera de monitoreo sin accesos repetidos', async () => {
  await render(<DetalleMp />);
  expect(screen.getByRole('image', { name: 'Disponibilidad del rango, 90%. 1 de 2 intervalos con lecturas.' })).toBeTruthy();
  expect(screen.getByRole('image', { name: 'Eficiencia del rango: 90,0%' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Mostrar PM10' })).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Reporte semanal' })).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Reporte mensual' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Informes PDF' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Configurar equipo' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Cargar histórico' })).toBeNull();
  expect(screen.queryByRole('button', { name: /guardar línea base/i })).toBeNull();
  expect(screen.queryByRole('button', { name: /anual/i })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Observaciones' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Alertas' })).toBeNull();
  expect(screen.getByText('Hora y fecha')).toBeTruthy();
  expect(screen.getByText('Último dato')).toBeTruthy();
});

test('los informes disponibles solo ofrecen descarga', async () => {
  await render(<DetalleMp />);
  await fireEvent.press(screen.getByRole('button', { name: 'Informes PDF' }));
  expect(screen.getByRole('button', { name: 'Descargar informes' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Enviar por correo' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar informes pdf' }));
  expect(screen.getByRole('tab', { name: 'Monitoreo en tiempo real', selected: true })).toBeTruthy();
});

test('el rol de sala de control conserva las opciones de monitoreo y oculta reportes como la web', async () => {
  mockRoles = ['Sala de Control MP'];
  await render(<DetalleMp />);
  expect(screen.getByRole('tab', { name: 'Monitoreo en tiempo real' })).toBeTruthy();
  expect(screen.queryByRole('tab', { name: 'Reporte semanal' })).toBeNull();
  expect(screen.queryByRole('tab', { name: 'Reporte mensual' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Informes PDF' })).toBeNull();
});

test('el marcador selecciona el equipo y el mapa se puede ocultar', async () => {
  await render(<MonitoreoMp />);
  await fireEvent.press(screen.getByRole('button', { name: 'Pantalla completa' }));
  expect(screen.getByRole('header', { name: 'Mapa en pantalla completa' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar mapa en pantalla completa' }));
  expect(screen.queryByRole('header', { name: 'Mapa en pantalla completa' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Marcador Equipo Norte' }));
  expect(screen.getByRole('button', { name: 'Ver detalle' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar resumen del equipo' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Ocultar mapa' }));
  expect(screen.queryByText('Mapa de equipos')).toBeNull();
  expect(screen.getByRole('button', { name: 'Ver mapa' })).toBeTruthy();
});

test('la orientación horizontal solo se solicita dentro de la sala de control y se restablece al salir', async () => {
  await render(<DetalleMp />);
  expect(mockOpcionesPantalla).toHaveBeenLastCalledWith(expect.objectContaining({ orientation: 'portrait_up' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Sala de control' }));
  expect(screen.getByText('Consola de sala de control')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Cambiar a vista horizontal' }));
  expect(mockOpcionesPantalla).toHaveBeenLastCalledWith(expect.objectContaining({ orientation: 'landscape' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Cambiar a vista vertical' }));
  expect(mockOpcionesPantalla).toHaveBeenLastCalledWith(expect.objectContaining({ orientation: 'portrait_up' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Cambiar a vista horizontal' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Salir de sala' }));
  expect(mockOpcionesPantalla).toHaveBeenLastCalledWith(expect.objectContaining({ orientation: 'portrait_up' }));
  expect(screen.getByRole('tab', { name: 'Monitoreo en tiempo real' })).toBeTruthy();
});

test('la navegación inferior cambia entre monitoreo y los reportes', async () => {
  await render(<DetalleMp />);
  expect(screen.getByText('Faena Norte')).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Reporte semanal' }));
  expect(screen.getByRole('header', { name: /^Semana / })).toBeTruthy();
  expect(screen.getByText('Faena Norte')).toBeTruthy();
  expect(screen.getByText('N.º de serie')).toBeTruthy();
  expect(screen.queryByText('Hora y fecha')).toBeNull();
  expect(screen.queryByText('Disponibilidad', { exact: true })).toBeNull();
  expect(screen.getByText('Disponibilidad del equipo')).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Reporte mensual' }));
  expect(screen.getByRole('button', { name: 'Seleccionar mes' })).toBeTruthy();
  expect(screen.getByText('Faena Norte')).toBeTruthy();
  expect(screen.queryByLabelText(/máximo \d/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Mostrar máximos diarios' }));
  expect(screen.getByLabelText(`Mar 01/12: eficiencia 95%, disponibilidad 85%, máximo ${(1250).toLocaleString('es-CL')} µg/m³`)).toBeTruthy();
  expect(screen.queryByText(/Promedio:.*Máximo:/)).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'Monitoreo en tiempo real' }));
  expect(screen.getByText('Eficiencia de supresión')).toBeTruthy();
});

test('cada sección del detalle empieza con su propio indicador de desplazamiento', async () => {
  const eventoAnimado = Animated.event;
  const simulacion = jest.spyOn(Animated, 'event').mockImplementation((mapeo, config) => eventoAnimado(mapeo, { ...config, useNativeDriver: false }));
  try {
    await render(<DetalleMp />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Reporte semanal' }));
    const semanal = screen.getByTestId('contenido-detalle-mp');
    const cursor = () => StyleSheet.flatten(screen.getByTestId('cursor-desplazamiento', { includeHiddenElements: true }).props.style);
    await fireEvent(semanal, 'layout', { nativeEvent: { layout: { width: 320, height: 400 } } });
    await fireEvent(semanal, 'contentSizeChange', 320, 1200);
    await fireEvent.scroll(semanal, { nativeEvent: { contentOffset: { x: 0, y: 400 }, layoutMeasurement: { width: 320, height: 400 }, contentSize: { width: 320, height: 1200 } } });
    expect(cursor().transform[0].translateY).toBeGreaterThan(0);
    await fireEvent.press(screen.getByRole('tab', { name: 'Reporte mensual' }));
    expect(screen.getByTestId('contenido-detalle-mp')).not.toBe(semanal);
    expect(cursor().transform[0].translateY).toBe(0);
    await fireEvent.press(screen.getByRole('tab', { name: 'Reporte semanal' }));
    const semanalRecargado = screen.getByTestId('contenido-detalle-mp');
    expect(semanalRecargado).not.toBe(semanal);
    await fireEvent(semanalRecargado, 'layout', { nativeEvent: { layout: { width: 320, height: 400 } } });
    await fireEvent(semanalRecargado, 'contentSizeChange', 320, 1200);
    expect(cursor().transform[0].translateY).toBe(0);
    await fireEvent.scroll(semanalRecargado, { nativeEvent: { contentOffset: { x: 0, y: 400 }, layoutMeasurement: { width: 320, height: 400 }, contentSize: { width: 320, height: 1200 } } });
    expect(cursor().transform[0].translateY).toBeGreaterThan(0);
  } finally {
    simulacion.mockRestore();
  }
});

test('la unidad elegida se comparte entre el tablero, el detalle y los reportes', async () => {
  const pantalla = await render(<MonitoreoMp />);
  await fireEvent.press(screen.getByRole('button', { name: 'Unidad: µg/m³' }));
  expect(screen.getByText('Promedio 1 h · mg/m³')).toBeTruthy();
  await pantalla.rerender(<DetalleMp />);
  expect(screen.getByRole('button', { name: 'Unidad: mg/m³' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Reporte semanal' }));
  expect(screen.getAllByText('PM10 · mg/m³')).toHaveLength(2);
  expect(screen.getByText('1,25 mg/m³')).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Reporte mensual' }));
  expect(screen.getByText('PM10 · mg/m³')).toBeTruthy();
  expect(screen.getByText('0,5 mg/m³')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Unidad: mg/m³' }));
  expect(screen.getByText('PM10 · µg/m³')).toBeTruthy();
  expect(screen.getByText('500 µg/m³')).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Monitoreo en tiempo real' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Sala de control' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Unidad de sala: µg/m³' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Salir de sala' }));
  expect(screen.getByRole('button', { name: 'Unidad: mg/m³' })).toBeTruthy();
  await pantalla.rerender(<MonitoreoMp />);
  expect(screen.getByRole('button', { name: 'Unidad: mg/m³' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Unidad: mg/m³' }));
  expect(screen.getByRole('button', { name: 'Unidad: µg/m³' })).toBeTruthy();
});

test('los gráficos seleccionan al apoyar el dedo y siguen el movimiento sin esperar ni soltar', async () => {
  mockHistorial = [mockEquipo.ultima_lectura, { ...mockEquipo.ultima_lectura, pm10: 2000, sensor_timestamp: '2026-12-16T12:01:00Z' }, { ...mockEquipo.ultima_lectura, pm10: 3000, sensor_timestamp: '2026-12-16T12:02:00Z' }];
  await render(<DetalleMp />);
  await fireEvent(screen.getByTestId('area-grafico-mp'), 'layout', { nativeEvent: { layout: { width: 240, height: 184 } } });
  expect(mockArrastreGrafico).not.toHaveProperty('activateAfterLongPress');
  expect(mockArrastreGrafico.activeOffsetX).toEqual([-1, 1]);
  expect(mockArrastreGrafico.failOffsetY).toEqual([-10, 10]);
  const concentracion = screen.getByRole('adjustable', { name: 'Gráfico de concentración' });
  expect(concentracion.props.onLongPress).toBeUndefined();
  await fireEvent(concentracion, 'pressIn', { nativeEvent: { locationX: 0 } });
  expect(screen.getByText(`PM10 ${(1000).toLocaleString('es-CL', { minimumFractionDigits: 2 })} µg/m³`)).toBeTruthy();
  expect(screen.getAllByText('16/12/2026 09:00:00').length).toBeGreaterThanOrEqual(2);
  await fireEvent(concentracion, 'pressMove', { nativeEvent: { locationX: 120, touches: [{}] } });
  expect(screen.getByText(`PM10 ${(2000).toLocaleString('es-CL', { minimumFractionDigits: 2 })} µg/m³`)).toBeTruthy();
  await act(() => mockArrastreGrafico.onUpdate({ x: 260, numberOfPointers: 1 }));
  expect(screen.getByText(`PM10 ${(3000).toLocaleString('es-CL', { minimumFractionDigits: 2 })} µg/m³`)).toBeTruthy();
  await act(() => mockArrastreGrafico.onUpdate({ x: -15, numberOfPointers: 2 }));
  expect(screen.getByText(`PM10 ${(3000).toLocaleString('es-CL', { minimumFractionDigits: 2 })} µg/m³`)).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Reporte mensual' }));
  await fireEvent(screen.getByTestId('area-grafico-reporte-mp'), 'layout', { nativeEvent: { layout: { width: 240, height: 224 } } });
  await fireEvent(screen.getByRole('adjustable', { name: 'Gráfico de concentración y eficiencia' }), 'pressIn', { nativeEvent: { locationX: 10 } });
  expect(screen.getByText('01/12/2026')).toBeTruthy();
  await act(() => mockArrastreGrafico.onUpdate({ x: 180, numberOfPointers: 1 }));
  expect(screen.getByText('02/12/2026')).toBeTruthy();
  await act(() => mockArrastreGrafico.onUpdate({ x: -10, numberOfPointers: 1 }));
  expect(screen.getByText('01/12/2026')).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Reporte semanal' }));
  for (const grafico of screen.getAllByTestId('area-grafico-reporte-mp')) {
    await fireEvent(grafico, 'layout', { nativeEvent: { layout: { width: 240, height: 200 } } });
  }
  const tendencias = screen.getAllByRole('adjustable', { name: 'Gráfico de concentración y eficiencia' });
  expect(tendencias).toHaveLength(2);
  for (const grafico of tendencias) {
    await fireEvent(grafico, 'pressIn', { nativeEvent: { locationX: 10 } });
    await fireEvent(grafico, 'pressMove', { nativeEvent: { locationX: 180, touches: [{}] } });
  }
  expect(screen.getByText('15/12/2026 · Turno día')).toBeTruthy();
  expect(screen.getByText('15/12/2026 · Turno noche')).toBeTruthy();
  await fireEvent(screen.getByTestId('disponibilidad-noche'), 'layout', { nativeEvent: { layout: { width: 240, height: 44 } } });
  await fireEvent(screen.getByRole('button', { name: 'Lun 14/12, Turno noche, 80%' }), 'pressIn');
  expect(screen.getByRole('button', { name: 'Lun 14/12, Turno noche, 80%', selected: true })).toBeTruthy();
  await act(() => mockArrastreGrafico.onUpdate({ x: 180, numberOfPointers: 1 }));
  expect(screen.getByRole('button', { name: 'Mar 15/12, Turno noche, 50%', selected: true })).toBeTruthy();
});

test('los calendarios consultan la semana y el mes elegidos y el PDF propone ese período', async () => {
  const hoy = fechaCalendarioMp();
  const lunes = inicioSemanaMp(hoy);
  const dia = new Date(Date.UTC(lunes.getUTCFullYear(), lunes.getUTCMonth(), 1));
  await render(<DetalleMp />);
  await fireEvent.press(screen.getByRole('tab', { name: 'Reporte semanal' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Semana anterior' }));
  const lunesAnterior = new Date(Date.UTC(lunes.getUTCFullYear(), lunes.getUTCMonth(), lunes.getUTCDate() - 7));
  expect(mockConsultar).toHaveBeenLastCalledWith('/mp/equipos/MP-1/weekly-report', { week_start: fechaIsoMp(lunesAnterior) });
  await fireEvent.press(screen.getByRole('button', { name: 'Semana siguiente' }));
  expect(mockConsultar).toHaveBeenLastCalledWith('/mp/equipos/MP-1/weekly-report', { week_start: fechaIsoMp(lunes) });
  await fireEvent.press(screen.getByRole('button', { name: 'Seleccionar fecha' }));
  await fireEvent.press(screen.getByRole('button', { name: dia.toLocaleDateString('es-CL', { timeZone: 'UTC', dateStyle: 'long' }) }));
  expect(mockConsultar).toHaveBeenCalledWith('/mp/equipos/MP-1/weekly-report', { week_start: fechaIsoMp(inicioSemanaMp(dia)) });
  await fireEvent.press(screen.getByRole('button', { name: 'Hoy' }));
  expect(mockConsultar).toHaveBeenLastCalledWith('/mp/equipos/MP-1/weekly-report', { week_start: fechaIsoMp(lunes) });
  await fireEvent.press(screen.getByRole('tab', { name: 'Reporte mensual' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Seleccionar mes' }));
  const febrero = new Date(Date.UTC(hoy.getUTCFullYear(), 1, 1));
  await fireEvent.press(screen.getByRole('button', { name: febrero.toLocaleDateString('es-CL', { timeZone: 'UTC', month: 'long', year: 'numeric' }) }));
  expect(mockConsultar).toHaveBeenCalledWith('/mp/equipos/MP-1/monthly-report', { month: fechaIsoMp(febrero).slice(0, 7) });
  await fireEvent.press(screen.getByRole('button', { name: 'Informes PDF' }));
  expect(screen.getByDisplayValue(fechaIsoMp(febrero).slice(0, 7))).toBeTruthy();
});

test('el rango personalizado se edita en un panel y se aplica solo si es válido', async () => {
  await render(<DetalleMp />);
  expect(screen.queryByLabelText('Desde (AAAA-MM-DD HH:mm)')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Personalizado' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Aplicar rango' }));
  expect(screen.getByText(/fecha final posterior/)).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Desde (AAAA-MM-DD HH:mm)'), '2026-12-01 08:00');
  await fireEvent.changeText(screen.getByLabelText('Hasta (AAAA-MM-DD HH:mm)'), '2026-12-01 20:00');
  await fireEvent.press(screen.getByRole('button', { name: 'Aplicar rango' }));
  expect(screen.queryByLabelText('Desde (AAAA-MM-DD HH:mm)')).toBeNull();
  expect(mockConsultar).toHaveBeenCalledWith('/mp/equipos/MP-1/resumen', {
    from: '2026-12-01T11:00:00.000Z', to: '2026-12-01T23:00:00.000Z',
  });
  expect(screen.getByText('01/12/2026 08:00 al 01/12/2026 20:00')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Personalizado' }));
  expect(screen.getByDisplayValue('2026-12-01 08:00')).toBeTruthy();
  expect(screen.getByDisplayValue('2026-12-01 20:00')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Desde (AAAA-MM-DD HH:mm)'), '2026-07-18 08:00');
  await fireEvent.changeText(screen.getByLabelText('Hasta (AAAA-MM-DD HH:mm)'), '2026-07-18 08:04');
  await fireEvent.press(screen.getByRole('button', { name: 'Aplicar rango' }));
  expect(mockConsultar).toHaveBeenCalledWith('/mp/equipos/MP-1/resumen', {
    from: '2026-07-18T12:00:00.000Z', to: '2026-07-18T12:04:00.000Z',
  });
  expect(screen.getByText('18/07/2026 08:00 al 18/07/2026 08:04')).toBeTruthy();
});

test('sin conexión no muestra lecturas guardadas como si fueran actuales', async () => {
  mockEnLinea = false;
  await render(<DetalleMp />);
  expect(screen.getByText('El monitoreo requiere conexión a internet.')).toBeTruthy();
  expect(screen.queryByText('Equipo Norte')).toBeNull();
});
