import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { MapaMp, type VistaMapaMp } from '@/components/monitoreo-mp/mapa';
import type { EquipoMp } from '@/types';

let mockWebView: Record<string, any> = {};
const mockInyectar = jest.fn();
jest.mock('react-native-webview', () => ({
  WebView: (props: Record<string, any>) => {
    const React = require('react');
    mockWebView = props;
    React.useImperativeHandle(props.ref, () => ({ injectJavaScript: mockInyectar }));
    return null;
  },
}));

const equipo = { id: 1, device_id: 'MP-1', nombre: 'Equipo', lat: -23, lng: -70 } as EquipoMp;

test('el mapa conserva su contenido al actualizar las lecturas y selecciona solo equipos autorizados', async () => {
  const seleccionar = jest.fn();
  const alInteractuar = jest.fn();
  const vista = await render(<MapaMp equipos={[equipo]} seleccionar={seleccionar} alInteractuar={alInteractuar} />);
  const fuente = mockWebView.source;
  const html = mockWebView.source.html;
  expect(mockWebView.nestedScrollEnabled).toBe(true);
  expect(html).toContain('touchZoom:true');
  await vista.rerender(<MapaMp equipos={[{ ...equipo, observaciones_count: 2 }]} seleccionar={seleccionar} alInteractuar={alInteractuar} />);
  expect(mockWebView.source.html).toBe(html);
  expect(mockWebView.source).toBe(fuente);
  await act(() => mockWebView.onMessage({ nativeEvent: { data: 'AJENO' } }));
  expect(seleccionar).not.toHaveBeenCalled();
  await act(() => mockWebView.onMessage({ nativeEvent: { data: 'MP-1' } }));
  expect(seleccionar).toHaveBeenCalledWith('MP-1');
  await act(() => mockWebView.onTouchStart());
  await act(() => mockWebView.onTouchEnd({ nativeEvent: { touches: [] } }));
  expect(alInteractuar.mock.calls).toEqual([[true], [false]]);
});

test('el botón restaura el encuadre y se conserva la vista al ampliar el mapa', async () => {
  let vista: VistaMapaMp | null = null;
  const memoria = { leer: () => vista, guardar: (nueva: VistaMapaMp | null) => { vista = nueva; } };
  const ampliar = jest.fn();
  mockInyectar.mockClear();
  const mapa = await render(<MapaMp equipos={[equipo]} seleccionar={jest.fn()} ampliar={ampliar} memoria={memoria} />);
  await act(() => mockWebView.onMessage({ nativeEvent: { data: 'vista-mp:[-23,-70,15]' } }));
  await fireEvent.press(screen.getByRole('button', { name: 'Pantalla completa' }));
  expect(ampliar).toHaveBeenCalled();
  await mapa.rerender(<MapaMp equipos={[equipo]} seleccionar={jest.fn()} completa memoria={memoria} />);
  await act(() => mockWebView.onLoadEnd());
  expect(mockInyectar).toHaveBeenCalledWith('window.abrirVistaMp?.([-23,-70],15); true;');
  await fireEvent.press(screen.getByRole('button', { name: 'Restablecer zoom' }));
  expect(vista).toBeNull();
  expect(mockInyectar).toHaveBeenLastCalledWith('window.restablecerVistaMp?.(); true;');
});
