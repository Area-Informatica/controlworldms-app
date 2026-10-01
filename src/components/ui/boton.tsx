import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Texto } from '@/components/ui/texto';
import { Fuentes, Radio, TactilMinimo } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type NombreIcono = ComponentProps<typeof Ionicons>['name'];

type Props = {
  titulo: string;
  onPress: () => void;
  variante?: 'primario' | 'secundario' | 'texto' | 'peligro';
  tamano?: 'normal' | 'grande' | 'compacto';
  icono?: NombreIcono;
  cargando?: boolean;
  deshabilitado?: boolean;
  /** Ocupa todo el ancho disponible. */
  ancho?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

export function Boton({
  titulo,
  onPress,
  variante = 'primario',
  tamano = 'normal',
  icono,
  cargando = false,
  deshabilitado = false,
  ancho = false,
  style,
  accessibilityHint,
}: Props) {
  const tema = useTheme();
  const inactivo = deshabilitado || cargando;

  const colores = {
    primario: { fondo: tema.primary, presionado: tema.primaryPressed, texto: tema.onPrimary, borde: 'transparent' },
    secundario: { fondo: tema.surface, presionado: tema.surfaceAlt, texto: tema.text, borde: tema.borderStrong },
    texto: { fondo: 'transparent', presionado: tema.primarySoft, texto: tema.tint, borde: 'transparent' },
    peligro: { fondo: tema.dangerSoft, presionado: tema.dangerBorder, texto: tema.danger, borde: tema.dangerBorder },
  }[variante];

  const alto = { normal: TactilMinimo, grande: 56, compacto: 40 }[tamano];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      disabled={inactivo}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        estilos.base,
        {
          minHeight: alto,
          backgroundColor: pressed ? colores.presionado : colores.fondo,
          borderColor: colores.borde,
          paddingHorizontal: tamano === 'compacto' ? 14 : 20,
          opacity: inactivo ? 0.5 : 1,
          alignSelf: ancho ? 'stretch' : 'auto',
        },
        style,
      ]}>
      {cargando ? (
        <ActivityIndicator color={colores.texto} />
      ) : (
        <View style={estilos.contenido}>
          {icono ? <Ionicons name={icono} size={tamano === 'compacto' ? 18 : 20} color={colores.texto} /> : null}
          <Texto
            style={{
              color: colores.texto,
              fontFamily: Fuentes.semibold,
              fontSize: tamano === 'grande' ? 17 : tamano === 'compacto' ? 14 : 16,
            }}>
            {titulo}
          </Texto>
        </View>
      )}
    </Pressable>
  );
}

/** Botón redondo solo con ícono, para acciones de barra o de tarjeta. */
export function BotonIcono({
  icono,
  onPress,
  etiqueta,
  color,
  fondo,
  tamano = 44,
}: {
  icono: NombreIcono;
  onPress: () => void;
  /** Texto para lectores de pantalla. */
  etiqueta: string;
  color?: string;
  fondo?: string;
  tamano?: number;
}) {
  const tema = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.icono,
        { width: tamano, height: tamano, backgroundColor: fondo ?? 'transparent', opacity: pressed ? 0.6 : 1 },
      ]}>
      <Ionicons name={icono} size={Math.round(tamano * 0.5)} color={color ?? tema.text} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    borderRadius: Radio.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contenido: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  icono: {
    borderRadius: Radio.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
