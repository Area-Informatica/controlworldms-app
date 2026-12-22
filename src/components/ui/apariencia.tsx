import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Aviso, Chip } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { ScrollConIndicador } from '@/components/ui/desplazamiento';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { guardarPreferenciaTema, useAparienciaPendiente, useTheme, type PreferenciaTema } from '@/hooks/use-theme';

const OPCIONES_TEMA: { valor: PreferenciaTema; texto: string }[] = [
  { valor: 'auto', texto: 'Sistema' },
  { valor: 'light', texto: 'Claro' },
  { valor: 'dark', texto: 'Oscuro' },
];

export function SelectorApariencia({ preferencia, cambiar }: {
  preferencia: PreferenciaTema;
  cambiar: (preferencia: PreferenciaTema) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm }}>
      {OPCIONES_TEMA.map(({ valor, texto }) => (
        <Chip key={valor} texto={texto} activo={preferencia === valor} onPress={() => cambiar(valor)} />
      ))}
    </View>
  );
}

/** Se muestra en el primer inicio del teléfono, antes o después de iniciar sesión. */
export function AparienciaInicial() {
  const tema = useTheme();
  const pendiente = useAparienciaPendiente();
  const insets = useSafeAreaInsets();
  const [elegida, setElegida] = useState<PreferenciaTema>('auto');
  const [error, setError] = useState(false);
  const [omitida, setOmitida] = useState(false);

  function confirmar(preferencia: PreferenciaTema) {
    try {
      guardarPreferenciaTema(preferencia);
    } catch {
      setError(true);
    }
  }

  if (!pendiente || omitida) return null;

  return (
    <Modal transparent animationType="fade" onRequestClose={() => {
      if (error) setOmitida(true);
      else confirmar('auto');
    }}>
      <View style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: Espacio.lg,
        paddingTop: Math.max(insets.top, Espacio.lg),
        paddingBottom: Math.max(insets.bottom, Espacio.lg),
        backgroundColor: tema.overlay,
      }}>
        <View accessibilityViewIsModal style={{
          width: '100%',
          maxWidth: 420,
          maxHeight: '100%',
          backgroundColor: tema.surface,
          borderRadius: Radio.xl,
        }}>
          <ScrollConIndicador style={{ flexGrow: 0 }} contentContainerStyle={{ padding: Espacio.xl, gap: Espacio.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.md }}>
              <View style={{ width: 48, height: 48, borderRadius: Radio.md, backgroundColor: tema.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="contrast-outline" size={26} color={tema.tint} accessible={false} />
              </View>
              <Texto variante="subtitulo" accessibilityRole="header" style={{ flex: 1 }}>Elija la apariencia</Texto>
            </View>
            <Texto>Seleccione el tema que prefiere para Control WorldMS.</Texto>
            <SelectorApariencia preferencia={elegida} cambiar={setElegida} />
            <Texto variante="secundario">Sistema sigue la configuración del teléfono.</Texto>
            <Texto variante="secundario">Puede cambiar esta opción más adelante en Perfil → Aplicación → Apariencia.</Texto>
            {error ? <Aviso tono="warning">No se pudo guardar la preferencia en el teléfono. Puede reintentar o continuar sin guardar.</Aviso> : null}
            <Boton titulo="Continuar" onPress={() => confirmar(elegida)} ancho />
            {error ? <Boton titulo="Continuar sin guardar" variante="texto" onPress={() => setOmitida(true)} ancho /> : null}
          </ScrollConIndicador>
        </View>
      </View>
    </Modal>
  );
}
