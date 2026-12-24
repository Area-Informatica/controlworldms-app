import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { SalaControlMp } from '@/components/monitoreo-mp/sala-control';
import * as config from '@/lib/config';
import type { EquipoMp, LecturaMp } from '@/types';

type Compartido = { value: number; set: (valor: number) => void; get: () => number };
const mockValores: Compartido[] = [];
let mockPellizco: { onUpdate: (evento: { scaleChange: number; focalX: number; focalY: number }) => void };
let mockArrastre: { onActivate: () => void; onUpdate: (evento: { translationX: number; translationY: number }) => void };
let mockArrastreGrafico: { block?: unknown; onUpdate: (evento: { x: number; numberOfPointers: number }) => void };
const mockConsultas: unknown[] = [];

jest.mock('react-native-reanimated', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (valor: number) => {
      const referencia = React.useRef<Compartido | null>(null);
      if (!referencia.current) {
        referencia.current = { value: valor, set(nuevo) { this.value = nuevo; }, get() { return this.value; } };
        mockValores.push(referencia.current);
      }
      return referencia.current;
    },
    useAnimatedStyle: (estilo: () => unknown) => estilo(),
  };
});
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePinchGesture: (gesto: typeof mockPellizco) => { mockPellizco = gesto; return gesto; },
  usePanGesture: (gesto: typeof mockArrastre & typeof mockArrastreGrafico) => {
    if (gesto.block) mockArrastreGrafico = gesto;
    else mockArrastre = gesto;
    return gesto;
  },
  useSimultaneousGestures: () => ({}),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@/components/monitoreo-mp/camara', () => ({ CamaraMp: () => null }));
jest.mock('@/hooks/use-consulta-mp', () => ({
  useConsultaMp: (ruta: string, consulta: unknown) => {
    mockConsultas.push(consulta);
    return { datos: ruta.endsWith('/resumen') ? {
      historial: [lectura, { ...lectura, pm10: 2000, sensor_timestamp: '2026-12-16T12:01:00Z' }],
      promedios: { pm10: 1000, pm25: 500 },
      disponibilidad: { uptime_percent: 90, expected_minutes: 10, active_minutes: 9, blocks: [] },
    } : { pm10: 1000 }, error: null, cargando: false };
  },
}));

const lectura: LecturaMp = { sensor_timestamp: '2026-12-16T12:00:00Z', pm1: null, pm25: 500, pm4: null, pm10: 1000, tsp_average: null };
const equipo = { device_id: 'MP-1', nombre: 'Equipo Norte', ubicacion: null, centro_costo: 'MEL', particula_medida: 'pm10', parametros_visibles: ['pm25', 'pm10'], linea_base: 10, ultima_lectura: lectura } as EquipoMp;

beforeEach(() => { mockValores.length = 0; mockConsultas.length = 0; });

test('la sala de control muestra la información completa sin etiquetas de demostración', async () => {
  const demo = jest.spyOn(config, 'recursosDemoActivos').mockReturnValue(true);
  try {
    await render(<SalaControlMp equipo={equipo} unidad="µg/m³" consulta={{ range: '6h' }} cambiarUnidad={jest.fn()} aplicarConsulta={jest.fn()} verCamara horizontal={false} cambiarOrientacion={jest.fn()} salir={jest.fn()} />);
    expect(screen.getByText('Equipo Norte')).toBeTruthy();
    expect(screen.queryByText(/demostración|de muestra/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Cambiar a vista (compacta|alternativa|completa)/ })).toBeNull();
    expect(screen.getByText('Máximo del rango')).toBeTruthy();
    expect(screen.getByText('Eficiencia histórica total')).toBeTruthy();
  } finally {
    demo.mockRestore();
  }
});

test('la sala muestra el rango seleccionado y permite ampliar, desplazar y reducir con gestos', async () => {
  const salir = jest.fn();
  const aplicarConsulta = jest.fn();
  await render(<SalaControlMp equipo={equipo} unidad="µg/m³" consulta={{ range: '24h' }} cambiarUnidad={jest.fn()} aplicarConsulta={aplicarConsulta} verCamara={false} horizontal={false} cambiarOrientacion={jest.fn()} salir={salir} />);
  expect(mockConsultas).toContainEqual({ range: '24h' });
  expect(mockArrastreGrafico.block).toBe(mockArrastre);
  await fireEvent(screen.getByTestId('area-grafico-mp'), 'layout', { nativeEvent: { layout: { width: 240, height: 170 } } });
  await fireEvent(screen.getByRole('adjustable', { name: 'Gráfico de concentración' }), 'pressIn', { nativeEvent: { locationX: 0 } });
  expect(screen.getByText('16/12/2026 09:00:00')).toBeTruthy();
  await act(() => mockArrastreGrafico.onUpdate({ x: 230, numberOfPointers: 1 }));
  expect(screen.getByText('16/12/2026 09:01:00')).toBeTruthy();
  expect(mockValores.slice(0, 3).map((valor) => valor.value)).toEqual([1, 0, 0]);
  expect(screen.getByText('Eficiencia de supresión')).toBeTruthy();
  expect(screen.getByText('Disponibilidad del equipo')).toBeTruthy();
  expect(screen.queryByText('Cámara en vivo')).toBeNull();
  expect(screen.getByRole('button', { name: '24 h', selected: true })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: '1 h' }));
  expect(aplicarConsulta).toHaveBeenCalledWith({ range: '1h' });
  await fireEvent.press(screen.getByRole('button', { name: 'Mostrar PM2.5' }));
  expect(screen.getByText('PM2.5 en vivo')).toBeTruthy();
  expect(screen.getByRole('image', { name: 'Eficiencia del rango: 90,0%' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Serie PM10', selected: false })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Serie PM10' }));
  expect(screen.getByRole('button', { name: 'Serie PM10', selected: true })).toBeTruthy();
  await fireEvent(screen.getByTestId('visor-sala'), 'layout', { nativeEvent: { layout: { width: 300, height: 500 } } });
  const tablero = screen.getByTestId('tablero-sala');
  const anchoTablero = Number(StyleSheet.flatten(tablero.props.style).width);
  await fireEvent(tablero, 'layout', { nativeEvent: { layout: { width: anchoTablero, height: anchoTablero * 500 / 300 } } });
  await act(() => mockPellizco.onUpdate({ scaleChange: 2, focalX: 225, focalY: 250 }));
  expect(mockValores[0].value).toBe(2);
  expect(mockValores[1].value).toBe(-75);
  await act(() => { mockArrastre.onActivate(); mockArrastre.onUpdate({ translationX: 900, translationY: 900 }); });
  expect(mockValores[1].value).toBeCloseTo(150);
  expect(mockValores[2].value).toBeCloseTo(250);
  expect(screen.queryByRole('button', { name: /Zoom 1×|Restablecer zoom/ })).toBeNull();
  await act(() => mockPellizco.onUpdate({ scaleChange: 0.25, focalX: 150, focalY: 250 }));
  expect(mockValores.slice(0, 3).map((valor) => valor.value)).toEqual([1, 0, 0]);
  await fireEvent.press(screen.getByRole('button', { name: 'Salir' }));
  expect(salir).toHaveBeenCalled();
});

test('la sala se adapta a la orientación y conserva los datos y selecciones', async () => {
  const cambiarOrientacion = jest.fn();
  const props = { equipo, unidad: 'mg/m³' as const, consulta: { range: '6h' }, cambiarUnidad: jest.fn(), aplicarConsulta: jest.fn(), verCamara: true, cambiarOrientacion, salir: jest.fn() };
  const sala = await render(<SalaControlMp {...props} horizontal={false} />);
  await fireEvent(screen.getByTestId('visor-sala'), 'layout', { nativeEvent: { layout: { width: 360, height: 600 } } });

  expect(screen.getByText('Máximo del rango')).toBeTruthy();
  expect(screen.getByText('Eficiencia histórica total')).toBeTruthy();
  expect(screen.getByTestId('contenido-sala')).toHaveStyle({ flexDirection: 'column' });
  expect(screen.getByTestId('area-grafico-mp').props.style.height).toBeGreaterThanOrEqual(170);
  await fireEvent.press(screen.getByRole('button', { name: 'Mostrar PM2.5' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Serie PM10' }));
  mockValores[0].value = 2;
  mockValores[1].value = 50;

  await fireEvent.press(screen.getByRole('button', { name: 'Cambiar a vista horizontal' }));
  expect(cambiarOrientacion).toHaveBeenCalledTimes(1);
  expect(mockValores.slice(0, 3).map((valor) => valor.value)).toEqual([1, 0, 0]);
  await sala.rerender(<SalaControlMp {...props} horizontal />);
  await fireEvent(screen.getByTestId('visor-sala'), 'layout', { nativeEvent: { layout: { width: 800, height: 320 } } });
  expect(screen.getByTestId('contenido-sala')).toHaveStyle({ flexDirection: 'row' });
  expect(screen.getByText('Máximo del rango')).toBeTruthy();
  expect(screen.getByText('Eficiencia histórica total')).toBeTruthy();
  expect(screen.getByText('Equipo Norte')).toBeTruthy();
  expect(screen.getByText('PM2.5 en vivo')).toBeTruthy();
  expect(screen.getByText('Eficiencia de supresión')).toBeTruthy();
  expect(screen.getByText('del rango seleccionado')).toBeTruthy();
  expect(screen.getByText('Disponibilidad del equipo')).toBeTruthy();
  expect(screen.getByText(/^Cámara( en vivo)?$/)).toBeTruthy();
  expect(screen.getByText('Tendencia del rango seleccionado')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Mostrar PM2.5', selected: true })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Serie PM10', selected: true })).toBeTruthy();
  expect(screen.getByRole('button', { name: '6 h', selected: true })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'mg/m³', selected: true })).toBeTruthy();

  expect(screen.getByRole('adjustable', { name: 'Gráfico de concentración' })).toBeTruthy();
  expect(screen.getByTestId('area-grafico-mp').props.style.height).toBeGreaterThanOrEqual(220);
  await fireEvent.press(screen.getByRole('button', { name: 'Cambiar a vista vertical' }));
  expect(cambiarOrientacion).toHaveBeenCalledTimes(2);
  await sala.rerender(<SalaControlMp {...props} horizontal={false} />);
  await fireEvent(screen.getByTestId('visor-sala'), 'layout', { nativeEvent: { layout: { width: 360, height: 600 } } });
  expect(screen.getByTestId('contenido-sala')).toHaveStyle({ flexDirection: 'column' });
  expect(screen.getByText('Máximo del rango')).toBeTruthy();
  expect(screen.getByText('Eficiencia histórica total')).toBeTruthy();
  expect(screen.getByText('PM2.5 en vivo')).toBeTruthy();
});

test('ambas orientaciones ocupan el ancho útil aunque el tablero sea más alto que el visor', async () => {
  await render(<SalaControlMp equipo={equipo} unidad="mg/m³" consulta={{ range: '6h' }} cambiarUnidad={jest.fn()} aplicarConsulta={jest.fn()} verCamara horizontal={false} cambiarOrientacion={jest.fn()} salir={jest.fn()} />);
  for (const { anchoVisor, altoVisor } of [{ anchoVisor: 360, altoVisor: 600 }, { anchoVisor: 800, altoVisor: 320 }]) {
    await fireEvent(screen.getByTestId('visor-sala'), 'layout', { nativeEvent: { layout: { width: anchoVisor, height: altoVisor } } });
    const tablero = screen.getByTestId('tablero-sala');
    const anchoInicial = Number(StyleSheet.flatten(tablero.props.style).width);
    const altoContenido = anchoInicial * altoVisor / anchoVisor * 1.2;
    const altoGrafico = screen.getByTestId('area-grafico-mp').props.style.height;
    await fireEvent(tablero, 'layout', { nativeEvent: { layout: { width: anchoInicial, height: altoContenido } } });

    const estilo = StyleSheet.flatten(screen.getByTestId('tablero-sala').props.style);
    const anchoAjustado = Number(estilo.width);
    const escala = Number(estilo.transform.at(-1).scale);
    expect(anchoAjustado).toBeGreaterThan(anchoInicial);
    expect(anchoAjustado * escala).toBeCloseTo(anchoVisor);
    expect(altoContenido * escala).toBeLessThanOrEqual(altoVisor);
    expect(Number(estilo.left) + (anchoAjustado - anchoVisor) / 2).toBeCloseTo(0);
    expect(screen.getByTestId('area-grafico-mp').props.style.height).toBe(altoGrafico);

  }
});
