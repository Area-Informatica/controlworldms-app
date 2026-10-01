import { File } from 'expo-file-system';
import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';

import { EstadoVacio } from '@/components/ui/basicos';
import { BotonIcono } from '@/components/ui/boton';
import { useTheme } from '@/hooks/use-theme';
import { compartirPdf } from '@/lib/documentos';

/**
 * Visor de PDF dentro de la app. Se usa en iOS, donde la vista web del sistema muestra
 * PDFs locales; en Android el archivo se abre con el visor instalado (ver lib/documentos).
 */
export default function Visor() {
  const tema = useTheme();
  const { uri, titulo } = useLocalSearchParams<{ uri: string; titulo?: string }>();

  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      <Stack.Screen
        options={{
          title: titulo ?? 'Documento',
          headerRight: () =>
            uri ? (
              <BotonIcono
                icono="share-outline"
                etiqueta="Compartir documento"
                color={tema.tint}
                onPress={() => compartirPdf(new File(uri), titulo ?? 'Documento').catch(() => {})}
              />
            ) : null,
        }}
      />
      {uri ? (
        <WebView
          source={{ uri }}
          originWhitelist={['*']}
          allowFileAccess
          allowingReadAccessToURL={uri}
          style={{ flex: 1, backgroundColor: tema.background }}
        />
      ) : (
        <EstadoVacio icono="document-outline" titulo="No se pudo abrir el documento" />
      )}
    </View>
  );
}
