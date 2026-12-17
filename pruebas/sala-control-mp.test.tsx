import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { SalaControlMp } from '@/components/monitoreo-mp/sala-control';
import type { EquipoMp, LecturaMp } from '@/types';

const mockValores: { value: number; set: (valor: number) => void }[] = [];
let mockPellizco: { onUpdate: (evento: { scaleChange: number }) => void };
let mockArrastre: { onActivate: () => void; onUpdate: (evento: { translationX: number; translationY: number }) => void };
const mockConsultas: unknown[] = [];

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (valor: number) => {
      const compartido = { value: valor, set(nuevo: number) { this.value = nuevo; } };
      mockValores.push(compartido);
      return compartido;
    },
    useAnimatedStyle: (estilo: () => unknown) => estilo(),
  };
});
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePinchGesture: (gesto: typeof mockPellizco) => { mockPellizco = gesto; return gesto; },
  usePanGesture: (gesto: typeof mockArrastre) => { mockArrastre = gesto; return gesto; },
  useSimultaneousGestures: () => ({}),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@/components/monitoreo-mp/camara', () => ({ CamaraMp: () => null }));
jest.mock('@/hooks/use-consulta-mp', () => ({
  useConsultaMp: (ruta: string, consulta: unknown) => {
    mockConsultas.push(consulta);
    return { datos: ruta.endsWith('/resumen') ? { historial: [], promedios: { pm10: 1000 }, disponibilidad: { uptime_percent: 90 } } : { pm10: 1000 }, error: null, cargando: false };
  },
}));

const lectura: LecturaMp = { sensor_timestamp: '2026-12-16T12:00:00Z', pm1: null, pm25: null, pm4: null, pm10: 1000, tsp_average: null };
const equipo = { device_id: 'MP-1', nombre: 'Equipo Norte', ubicacion: null, centro_costo: 'MEL', particula_medida: 'pm10', parametros_visibles: ['pm10'], linea_base: 10, ultima_lectura: lectura } as EquipoMp;

beforeEach(() => { mockValores.length = 0; mockConsultas.length = 0; });

test('la sala muestra el rango seleccionado y permite ampliar, desplazar y restablecer', async () => {
  const salir = jest.fn();
  await render(<SalaControlMp equipo={equipo} unidad="µg/m³" consulta={{ range: '24h' }} cambiarUnidad={jest.fn()} verCamara={false} salir={salir} />);
  expect(mockConsultas).toContainEqual({ range: '24h' });
  expect(screen.getByText('EFICIENCIA DE SUPRESIÓN')).toBeTruthy();
  expect(screen.getByText('PROMEDIO DEL RANGO · 24H')).toBeTruthy();
  mockValores[5].value = 300;
  mockValores[6].value = 500;
  await act(() => mockPellizco.onUpdate({ scaleChange: 2 }));
  expect(mockValores[0].value).toBe(2);
  await act(() => { mockArrastre.onActivate(); mockArrastre.onUpdate({ translationX: 900, translationY: 900 }); });
  expect(mockValores[1].value).toBe(150);
  expect(mockValores[2].value).toBe(250);
  await fireEvent.press(screen.getByRole('button', { name: 'Restablecer zoom' }));
  expect(mockValores.slice(0, 3).map((valor) => valor.value)).toEqual([1, 0, 0]);
  await fireEvent.press(screen.getByRole('button', { name: 'Salir' }));
  expect(salir).toHaveBeenCalled();
});
