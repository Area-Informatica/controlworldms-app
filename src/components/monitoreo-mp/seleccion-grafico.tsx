import { Pressable, StyleSheet, View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

type GestoArrastre = ReturnType<typeof usePanGesture>;

export function useArrastreGraficoMp(seleccionar: (x: number) => void, arrastreSala?: GestoArrastre) {
  return usePanGesture({
    disableReanimated: true,
    activeOffsetX: [-1, 1],
    failOffsetY: [-10, 10],
    maxPointers: 1,
    shouldCancelWhenOutside: false,
    block: arrastreSala,
    onActivate: (evento) => seleccionar(evento.x),
    onUpdate: (evento) => {
      if (evento.numberOfPointers > 1) return;
      seleccionar(evento.x);
    },
  });
}

/** El contacto y los primeros movimientos seleccionan incluso antes de que se active el arrastre nativo. */
export function SeleccionGraficoMp({ etiqueta, seleccionar, acciones, alAccion, arrastreSala }: {
  etiqueta: string;
  seleccionar: (x: number) => void;
  acciones: { name: 'increment' | 'decrement'; label: string }[];
  alAccion: (evento: AccessibilityActionEvent) => void;
  arrastreSala?: GestoArrastre;
}) {
  const arrastre = useArrastreGraficoMp(seleccionar, arrastreSala);
  function alTocar(evento: GestureResponderEvent) {
    const { locationX, touches } = evento.nativeEvent;
    if (touches?.length > 1 || !Number.isFinite(locationX)) return;
    seleccionar(locationX);
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={arrastre} touchAction="pan-y">
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel={etiqueta}
          accessibilityHint="Toque el gráfico y deslice el dedo hacia los lados para consultar los datos."
          accessibilityActions={acciones}
          onAccessibilityAction={alAccion}
          onPressIn={alTocar}
          onPressMove={alTocar}
          onPress={alTocar}
          style={{ flex: 1 }}
        />
      </GestureDetector>
    </View>
  );
}
