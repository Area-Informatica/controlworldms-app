import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

type GestoArrastre = ReturnType<typeof usePanGesture>;

export function useArrastreGraficoMp(seleccionar: (x: number) => void, arrastreSala?: GestoArrastre) {
  return usePanGesture({
    runOnJS: true,
    activateAfterLongPress: 250,
    maxPointers: 1,
    shouldCancelWhenOutside: false,
    block: arrastreSala,
    onActivate: (evento) => seleccionar(evento.x),
    onUpdate: (evento) => { if (evento.numberOfPointers === 1) seleccionar(evento.x); },
  });
}

/** Un toque selecciona un punto; mantener el dedo permite recorrer la serie. */
export function SeleccionGraficoMp({ etiqueta, seleccionar, acciones, alAccion, arrastreSala }: {
  etiqueta: string;
  seleccionar: (x: number) => void;
  acciones: { name: 'increment' | 'decrement'; label: string }[];
  alAccion: (evento: AccessibilityActionEvent) => void;
  arrastreSala?: GestoArrastre;
}) {
  const arrastre = useArrastreGraficoMp(seleccionar, arrastreSala);

  return (
    <View style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={arrastre} touchAction="pan-y">
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel={etiqueta}
          accessibilityHint="Toque un punto o mantenga presionado y deslice el dedo para consultar los datos."
          accessibilityActions={acciones}
          onAccessibilityAction={alAccion}
          onPress={(evento) => seleccionar(evento.nativeEvent.locationX)}
          style={{ flex: 1 }}
        />
      </GestureDetector>
    </View>
  );
}
