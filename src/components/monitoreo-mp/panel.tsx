import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScrollConIndicador } from '@/components/ui/desplazamiento';
import { BotonIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Panel inferior que comparte la misma navegación para resúmenes y formularios. */
export function PanelMp({ titulo, subtitulo, cerrar, volver, completo = false, children }: {
  titulo: string;
  subtitulo?: string;
  cerrar: () => void;
  volver?: () => void;
  completo?: boolean;
  children: ReactNode;
}) {
  const tema = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal transparent statusBarTranslucent={completo} navigationBarTranslucent={completo} animationType={completo ? 'fade' : 'slide'} onRequestClose={volver ?? cerrar}>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: tema.overlay }}
      >
        <View accessibilityViewIsModal style={{
          backgroundColor: tema.surface,
          borderTopLeftRadius: completo ? 0 : Radio.xl,
          borderTopRightRadius: completo ? 0 : Radio.xl,
          maxHeight: completo ? undefined : '90%',
          flex: completo ? 1 : undefined,
          paddingLeft: completo ? insets.left : Espacio.lg,
          paddingRight: completo ? insets.right : Espacio.lg,
          paddingTop: (completo ? insets.top : 0) + Espacio.md,
          paddingBottom: Math.max(Espacio.md, insets.bottom),
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.sm, paddingBottom: Espacio.sm, paddingHorizontal: completo ? Espacio.lg : 0 }}>
            {volver ? <BotonIcono icono="arrow-back" etiqueta="Volver al resumen" onPress={volver} /> : null}
            <View style={{ flex: 1 }}>
              <Texto variante="subtitulo" accessibilityRole="header">{titulo}</Texto>
              {subtitulo ? <Texto variante="secundario">{subtitulo}</Texto> : null}
            </View>
            <BotonIcono icono={completo ? 'contract-outline' : 'close'} etiqueta={`Cerrar ${titulo.toLocaleLowerCase('es-CL')}`} onPress={cerrar} />
          </View>
          {completo ? <View style={{ flex: 1 }}>{children}</View> : (
            <ScrollConIndicador key={titulo} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
              {children}
            </ScrollConIndicador>
          )}
        </View>
      </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}
