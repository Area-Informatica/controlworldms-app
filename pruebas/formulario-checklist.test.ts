import { armarFormulario } from '@/lib/formulario-checklist';
import { carga } from './datos';

jest.mock('expo-file-system', () => ({
  File: class {
    name: string;
    type: string;
    constructor(uri: string) {
      this.name = uri.split('/').pop() ?? '';
      this.type = this.name.endsWith('.png') ? 'image/png' : 'image/jpeg';
    }
    async bytes() { return new Uint8Array([65, 66, 67]); }
  },
}));

test('Expo convierte firma, fotos e incidentes a multipart con los nombres que espera el servidor', async () => {
  const FormDataOriginal = globalThis.FormData;
  const RNFormData = jest.requireActual('react-native/Libraries/Network/FormData').default;
  const { installFormDataPatch } = jest.requireActual('expo/src/winter/FormData');
  const { convertFormDataAsync } = jest.requireActual('expo/src/winter/fetch/convertFormData');
  globalThis.FormData = installFormDataPatch(RNFormData);

  try {
    const form = armarFormulario(carga('uuid-de-prueba'));
    const { body } = await convertFormDataAsync(form, 'limite');
    const texto = new TextDecoder().decode(body);

    expect(texto).toContain('name="client_uuid"\r\n\r\nuuid-de-prueba');
    expect(texto).toContain('name="firma"; filename="firma.png"\r\ncontent-type: image/png');
    expect(texto).toContain('name="fotos[4]"; filename="foto4.jpg"\r\ncontent-type: image/jpeg');
    expect(texto).toContain('name="incidentes_fotos[0]"; filename="inc.jpg"\r\ncontent-type: image/jpeg');
    expect(texto).toContain('name="archivos_esperados"\r\n\r\n3');
    expect(texto.match(/\r\n\r\nABC\r\n/g)).toHaveLength(3);
  } finally {
    globalThis.FormData = FormDataOriginal;
  }
});
