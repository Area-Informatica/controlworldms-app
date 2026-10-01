import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import type { NombreIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Fuentes, Radio, TactilMinimo } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = TextInputProps & {
  rotulo?: string;
  error?: string | null;
  ayuda?: string;
  icono?: NombreIcono;
  /** Elemento al final del campo (unidad, botón para mostrar la clave…). */
  final?: ReactNode;
};

export function Campo({ rotulo, error, ayuda, icono, final, style, multiline, onFocus, onBlur, ...resto }: Props) {
  const tema = useTheme();
  const [enfocado, setEnfocado] = useState(false);

  const borde = error ? tema.danger : enfocado ? tema.tint : tema.borderStrong;

  return (
    <View style={{ gap: 6 }}>
      {rotulo ? <Texto variante="secundarioMedio">{rotulo}</Texto> : null}
      <View
        style={[
          estilos.caja,
          {
            backgroundColor: tema.surface,
            borderColor: borde,
            borderWidth: enfocado || error ? 1.5 : 1,
            alignItems: multiline ? 'flex-start' : 'center',
          },
        ]}>
        {icono ? <Ionicons name={icono} size={20} color={tema.textMuted} style={multiline && { marginTop: 14 }} /> : null}
        <TextInput
          {...resto}
          multiline={multiline}
          accessibilityLabel={resto.accessibilityLabel ?? rotulo}
          placeholderTextColor={tema.textMuted}
          selectionColor={tema.tint}
          onFocus={(e) => {
            setEnfocado(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setEnfocado(false);
            onBlur?.(e);
          }}
          style={[
            estilos.entrada,
            { color: tema.text },
            multiline && { minHeight: 88, textAlignVertical: 'top', paddingVertical: 12 },
            style,
          ]}
        />
        {final}
      </View>
      {error ? (
        <Texto variante="secundario" style={{ color: tema.danger }}>
          {error}
        </Texto>
      ) : ayuda ? (
        <Texto variante="secundario" color="tenue">
          {ayuda}
        </Texto>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    flexDirection: 'row',
    gap: 10,
    minHeight: TactilMinimo + 4,
    paddingHorizontal: 14,
    borderRadius: Radio.md,
  },
  entrada: {
    flex: 1,
    fontFamily: Fuentes.regular,
    fontSize: 16,
    paddingVertical: 0,
  },
});
