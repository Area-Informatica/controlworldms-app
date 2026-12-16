import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Encabezado de las pestañas: título grande, subtítulo y una acción a la derecha. */
export function EncabezadoPestana({
  titulo,
  subtitulo,
  derecha,
  children,
  bajoBarra = false,
}: {
  titulo: string;
  subtitulo?: string;
  derecha?: ReactNode;
  /** Contenido fijo bajo el título (buscador, filtros). */
  children?: ReactNode;
  /** La barra de navegación ya cubre el área segura superior. */
  bajoBarra?: boolean;
}) {
  const tema = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        paddingTop: (bajoBarra ? 0 : insets.top) + Espacio.md,
        paddingHorizontal: Espacio.lg,
        paddingBottom: Espacio.md,
        gap: Espacio.md,
        backgroundColor: tema.background,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.md }}>
        <View style={{ flex: 1 }}>
          <Texto variante="titulo" accessibilityRole="header">
            {titulo}
          </Texto>
          {subtitulo ? <Texto variante="secundario">{subtitulo}</Texto> : null}
        </View>
        {derecha}
      </View>
      {children}
    </View>
  );
}
