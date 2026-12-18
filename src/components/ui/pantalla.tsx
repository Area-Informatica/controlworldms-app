import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import { useEsquema, useTheme } from '@/hooks/use-theme';

/** Encabezado de las pestañas: título grande, subtítulo y una acción a la derecha. */
export function EncabezadoPestana({
  titulo,
  subtitulo,
  derecha,
  children,
  bajoBarra = false,
  marca = false,
}: {
  titulo: string;
  subtitulo?: string;
  derecha?: ReactNode;
  /** Contenido fijo bajo el título (buscador, filtros). */
  children?: ReactNode;
  /** La barra de navegación ya cubre el área segura superior. */
  bajoBarra?: boolean;
  /** Usa el fondo corporativo en el tema claro. */
  marca?: boolean;
}) {
  const tema = useTheme();
  const esquema = useEsquema();
  const enfocada = useIsFocused();
  const conMarca = marca && esquema === 'light';
  const insets = useSafeAreaInsets();

  return (
    <View
      testID="encabezado-pestana"
      style={{
        paddingTop: (bajoBarra ? 0 : insets.top) + Espacio.md,
        paddingHorizontal: Espacio.lg,
        paddingBottom: Espacio.md,
        gap: Espacio.md,
        backgroundColor: conMarca ? tema.hero : tema.background,
      }}>
      {conMarca && enfocada ? <StatusBar style="light" /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.md }}>
        <View style={{ flex: 1 }}>
          <Texto variante="titulo" accessibilityRole="header" color={conMarca ? 'sobrePrimario' : undefined}>
            {titulo}
          </Texto>
          {subtitulo ? <Texto variante="secundario" color={conMarca ? 'sobrePrimario' : undefined}>{subtitulo}</Texto> : null}
        </View>
        {derecha}
      </View>
      {children}
    </View>
  );
}
