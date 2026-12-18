import { fireEvent, render, screen } from '@testing-library/react-native';
import { Animated, FlatList, StyleSheet, Text } from 'react-native';

import { renderScrollConIndicador, ScrollConIndicador } from '@/components/ui/desplazamiento';

const eventoAnimado = Animated.event;

beforeEach(() => {
  // Jest no ejecuta el controlador nativo. Se prueba el mismo grafo con el controlador JS.
  jest.spyOn(Animated, 'event').mockImplementation((mapeo, config) => eventoAnimado(mapeo, { ...config, useNativeDriver: false }));
});

afterEach(() => jest.restoreAllMocks());

function cursor() {
  return StyleSheet.flatten(screen.getByTestId('cursor-desplazamiento', { includeHiddenElements: true }).props.style);
}

function pista() {
  return StyleSheet.flatten(screen.getByTestId('indicador-desplazamiento', { includeHiddenElements: true }).props.style);
}

function eventoScroll(x: number, y: number, ancho: number, alto: number, anchoContenido: number, altoContenido: number) {
  return {
    nativeEvent: {
      contentOffset: { x, y },
      layoutMeasurement: { width: ancho, height: alto },
      contentSize: { width: anchoContenido, height: altoContenido },
      contentInset: { top: 0, left: 0, bottom: 0, right: 0 },
      zoomScale: 1,
    },
    timeStamp: Date.now(),
  };
}

test('el indicador conserva su nodo y sigue la posición al cargar, reducir y volver a ampliar contenido', async () => {
  const alScroll = jest.fn();
  const dividir = jest.spyOn(Animated, 'divide');
  await render(<ScrollConIndicador testID="scroll-prueba" onScroll={alScroll}><Text>Contenido</Text></ScrollConIndicador>);
  const scroll = screen.getByTestId('scroll-prueba');
  const nodo = screen.getByTestId('cursor-desplazamiento', { includeHiddenElements: true });
  expect(pista().opacity).toBe(0);
  await fireEvent(scroll, 'layout', { nativeEvent: { layout: { width: 320, height: 200 } } });
  await fireEvent(scroll, 'contentSizeChange', 320, 800);
  expect(pista().opacity).toBe(1);
  expect(cursor().height).toBeCloseTo(48);
  await fireEvent.scroll(scroll, eventoScroll(0, 300, 320, 200, 320, 800));
  expect(cursor().transform[0].translateY).toBeCloseTo(72);
  expect(alScroll).toHaveBeenCalledTimes(1);
  await fireEvent(scroll, 'contentSizeChange', 320, 100);
  expect(pista().opacity).toBe(0);
  expect(cursor().transform[0].translateY).toBe(0);
  expect(screen.getByTestId('cursor-desplazamiento', { includeHiddenElements: true })).toBe(nodo);
  await fireEvent(scroll, 'contentSizeChange', 320, 1000);
  expect(pista().opacity).toBe(1);
  expect(cursor().transform[0].translateY).toBe(0);
  await fireEvent.scroll(scroll, eventoScroll(0, 400, 320, 200, 320, 1000));
  expect(cursor().transform[0].translateY).toBeCloseTo(76.8);
  expect(dividir).toHaveBeenCalledTimes(1);
});

test('el indicador horizontal calcula el avance y corrige el límite cuando cambia el ancho', async () => {
  await render(<ScrollConIndicador horizontal testID="scroll-horizontal"><Text>Contenido</Text></ScrollConIndicador>);
  const scroll = screen.getByTestId('scroll-horizontal');
  await fireEvent.scroll(scroll, eventoScroll(320, 0, 320, 100, 960, 100));
  expect(cursor().width).toBeCloseTo(104);
  expect(cursor().transform[0].translateX).toBeCloseTo(104);
  await fireEvent(scroll, 'contentSizeChange', 480, 100);
  expect(cursor().width).toBeCloseTo(208);
  expect(cursor().transform[0].translateX).toBeCloseTo(104);
  await fireEvent.scroll(scroll, eventoScroll(0, 0, 320, 100, 480, 100));
  expect(cursor().transform[0].translateX).toBe(0);
});

test('las listas conservan su evento de scroll y el indicador se actualiza con sus medidas', async () => {
  const alScroll = jest.fn();
  await render(<FlatList
    testID="lista-prueba"
    data={['A', 'B', 'C']}
    keyExtractor={(item) => item}
    renderItem={({ item }) => <Text>{item}</Text>}
    renderScrollComponent={renderScrollConIndicador}
    onScroll={alScroll}
  />);
  await fireEvent.scroll(screen.getByTestId('lista-prueba'), eventoScroll(0, 300, 320, 200, 320, 800));
  expect(alScroll).toHaveBeenCalled();
  expect(pista().opacity).toBe(1);
  expect(cursor().transform[0].translateY).toBeCloseTo(72);
});
