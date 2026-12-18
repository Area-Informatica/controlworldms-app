import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Animated, Platform, RefreshControl, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, type ScrollViewProps } from 'react-native';

import { Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const GROSOR = 4;
const MARGEN = Espacio.xs;

/** Indicador persistente y con contraste, visible solo cuando el contenido desborda. */
export function ScrollConIndicador({
  ref, horizontal, style, onLayout, onContentSizeChange, onScroll, ...props
}: ScrollViewProps & { ref?: Ref<ComponentRef<typeof ScrollView>> }) {
  const tema = useTheme();
  const [medidas, setMedidas] = useState<{ visor: number; contenido: number | null }>({ visor: 0, contenido: null });
  const medidasActuales = useRef(medidas);
  const posicionInicial = horizontal ? props.contentOffset?.x ?? 0 : props.contentOffset?.y ?? 0;
  const ultimaPosicion = useRef(posicionInicial);
  const [animacion] = useState(() => {
    const posicion = new Animated.Value(posicionInicial);
    const limite = new Animated.Value(1);
    const recorridoCursor = new Animated.Value(0);
    const avance = Animated.divide(posicion, limite).interpolate({
      inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp',
    });
    return { posicion, limite, recorridoCursor, traslado: Animated.multiply(avance, recorridoCursor) };
  });

  const actualizarMedidas = useCallback((visor?: number, contenido?: number) => {
    const previas = medidasActuales.current;
    const nuevas = { visor: visor ?? previas.visor, contenido: contenido ?? previas.contenido };
    if (nuevas.visor === previas.visor && nuevas.contenido === previas.contenido) return;
    medidasActuales.current = nuevas;
    setMedidas(nuevas);
  }, []);

  const alDesplazar = useCallback((evento: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = evento.nativeEvent;
    ultimaPosicion.current = horizontal ? contentOffset.x : contentOffset.y;
    actualizarMedidas(horizontal ? layoutMeasurement?.width : layoutMeasurement?.height,
      horizontal ? contentSize?.width : contentSize?.height);
    onScroll?.(evento);
  }, [actualizarMedidas, horizontal, onScroll]);

  const manejarScroll = useMemo(() => Animated.event(
    [{ nativeEvent: { contentOffset: horizontal ? { x: animacion.posicion } : { y: animacion.posicion } } }],
    // Animated.event registra el callback; las referencias solo se leen al recibir onScroll.
    // eslint-disable-next-line react-hooks/refs
    { useNativeDriver: Platform.OS !== 'web', listener: alDesplazar },
  ), [alDesplazar, animacion, horizontal]);

  const { visor, contenido } = medidas;
  const recorrido = Math.max(0, (contenido ?? 0) - visor);
  const visible = visor > 0 && recorrido > 1;
  const largo = Math.max(0, visor - 2 * MARGEN);
  const indicador = visible ? Math.min(largo, Math.max(24, largo * visor / Math.max(contenido ?? 0, 1))) : 0;

  useLayoutEffect(() => {
    animacion.limite.setValue(Math.max(1, recorrido));
    animacion.recorridoCursor.setValue(visible ? largo - indicador : 0);
    // Al reducir el contenido, el desplazamiento real se limita al nuevo recorrido.
    if (visor > 0 && contenido != null && ultimaPosicion.current > recorrido) {
      ultimaPosicion.current = recorrido;
      animacion.posicion.setValue(recorrido);
    }
  }, [animacion, contenido, indicador, largo, recorrido, visible, visor]);

  return (
    <View style={[estilos.contenedor, style]}>
      <Animated.ScrollView
        {...props}
        ref={ref}
        horizontal={horizontal}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={props.scrollEventThrottle ?? 16}
        onLayout={(evento) => {
          const { width, height } = evento.nativeEvent.layout;
          actualizarMedidas(horizontal ? width : height);
          onLayout?.(evento);
        }}
        onContentSizeChange={(width, height) => {
          actualizarMedidas(undefined, horizontal ? width : height);
          onContentSizeChange?.(width, height);
        }}
        onScroll={manejarScroll}
      />
      {/* El cursor permanece montado aunque no haya desborde. Desmontarlo puede destruir
          el nodo de Animated al que sigue conectado el evento de desplazamiento nativo. */}
      <View testID="indicador-desplazamiento" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[estilos.pista, horizontal ? estilos.horizontal : estilos.vertical, { backgroundColor: tema.borderStrong, opacity: visible ? 1 : 0 }]}>
        <Animated.View testID="cursor-desplazamiento" style={[
          estilos.cursor,
          { backgroundColor: tema.textSecondary },
          horizontal
            ? { width: indicador, height: GROSOR, transform: [{ translateX: animacion.traslado }] }
            : { width: GROSOR, height: indicador, transform: [{ translateY: animacion.traslado }] },
        ]} />
      </View>
    </View>
  );
}

export function renderScrollConIndicador({ onRefresh, refreshing, progressViewOffset, refreshControl, ...props }: ScrollViewProps & {
  onRefresh?: () => void; refreshing?: boolean; progressViewOffset?: number;
}) {
  const control = refreshControl ?? (onRefresh ? (
    <RefreshControl refreshing={refreshing ?? false} onRefresh={onRefresh} progressViewOffset={progressViewOffset} />
  ) : undefined);
  return <ScrollConIndicador {...props} refreshControl={control} />;
}

const estilos = StyleSheet.create({
  contenedor: { flexGrow: 1, flexShrink: 1 },
  pista: { position: 'absolute', borderRadius: Radio.pill },
  vertical: { top: MARGEN, bottom: MARGEN, right: 2, width: GROSOR },
  horizontal: { left: MARGEN, right: MARGEN, bottom: 2, height: GROSOR },
  cursor: { borderRadius: Radio.pill },
});
