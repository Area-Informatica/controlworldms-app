import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScrollConIndicador } from '@/components/ui/desplazamiento';
import { BotonIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { useEsquema, useTheme } from '@/hooks/use-theme';

/** Panel inferior que comparte la misma navegación para resúmenes y formularios. */
export function PanelMp({ titulo, subtitulo, cerrar, volver, completo = false, cabeceraMarca = false, horizontal = false, alTocar, children }: {
  titulo: string;
  subtitulo?: string;
  cerrar: () => void;
  volver?: () => void;
  completo?: boolean;
  cabeceraMarca?: boolean;
  horizontal?: boolean;
  alTocar?: () => void;
  children: ReactNode;
}) {
  const tema = useTheme();
  const esquema = useEsquema();
  const conMarca = cabeceraMarca && !completo && esquema === 'light';
  const insets = useSafeAreaInsets();

  return (
    <Modal transparent statusBarTranslucent={completo} navigationBarTranslucent={completo} animationType={completo ? 'fade' : 'slide'} onRequestClose={volver ?? cerrar}
      supportedOrientations={horizontal ? ['landscape-left', 'landscape-right'] : ['portrait']}>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardAvoidingView
        onTouchStart={alTocar}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: tema.overlay }}
      >
        <View testID="panel-mp" accessibilityViewIsModal style={{
          backgroundColor: tema.surface,
          borderTopLeftRadius: completo ? 0 : Radio.xl,
          borderTopRightRadius: completo ? 0 : Radio.xl,
          maxHeight: completo ? undefined : '90%',
          flex: completo ? 1 : undefined,
          paddingLeft: completo || horizontal ? insets.left : 0,
          paddingRight: completo || horizontal ? insets.right : 0,
          paddingTop: (completo ? insets.top : 0) + Espacio.md,
          paddingBottom: Math.max(Espacio.md, insets.bottom),
        }}>
          <View style={[{ flexDirection: 'row', alignItems: 'center', gap: Espacio.sm, paddingBottom: Espacio.sm, paddingHorizontal: Espacio.lg }, conMarca && {
            backgroundColor: tema.hero, borderTopLeftRadius: Radio.xl, borderTopRightRadius: Radio.xl,
            marginTop: -Espacio.md, marginBottom: Espacio.sm,
            paddingVertical: Espacio.sm,
          }]}>
            {volver ? <BotonIcono icono="arrow-back" etiqueta="Volver al resumen" onPress={volver} color={conMarca ? tema.onPrimary : undefined} /> : null}
            <View style={{ flex: 1 }}>
              <Texto variante="subtitulo" accessibilityRole="header" color={conMarca ? 'sobrePrimario' : undefined}>{titulo}</Texto>
              {subtitulo ? <Texto variante="secundario" color={conMarca ? 'sobrePrimario' : undefined}>{subtitulo}</Texto> : null}
            </View>
            <BotonIcono icono={completo ? 'contract-outline' : 'close'} etiqueta={`Cerrar ${titulo.toLocaleLowerCase('es-CL')}`} onPress={cerrar} color={conMarca ? tema.onPrimary : undefined} />
          </View>
          {completo ? <View style={{ flex: 1 }}>{children}</View> : (
            <ScrollConIndicador key={titulo} testID="contenido-panel-mp" keyboardShouldPersistTaps="handled" alwaysBounceVertical={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: Espacio.lg }}>
              {children}
            </ScrollConIndicador>
          )}
        </View>
      </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}
