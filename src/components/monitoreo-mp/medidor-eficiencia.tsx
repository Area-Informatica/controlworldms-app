import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Texto } from '@/components/ui/texto';
import { Espacio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const ARCO = 'M 14 62 A 53 53 0 0 1 120 62';
const LARGO = Math.PI * 53;

export function MedidorEficienciaMp({ valor, color, alto = 48 }: {
  valor: number | null; color: string; alto?: number;
}) {
  const tema = useTheme();
  const texto = valor == null ? '—' : `${valor.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Eficiencia del rango: ${texto}`} style={{ gap: Espacio.xs }}>
      <View style={{ alignItems: 'center', justifyContent: 'flex-end', height: alto }}>
        <Svg width="100%" height={alto} viewBox="0 0 134 66" style={StyleSheet.absoluteFill} accessible={false}>
          <Path d={ARCO} fill="none" stroke={tema.border} strokeWidth={9} strokeLinecap="round" />
          {valor != null && valor > 0 ? (
            <Path d={ARCO} fill="none" stroke={color} strokeWidth={9} strokeLinecap="round" strokeDasharray={[LARGO, LARGO]} strokeDashoffset={LARGO * (1 - valor / 100)} />
          ) : null}
        </Svg>
        <Texto variante={alto > 60 ? 'titulo' : 'destacado'} style={{ color, fontVariant: ['tabular-nums'] }}>{texto}</Texto>
      </View>
      <Texto variante="secundario" style={{ textAlign: 'center' }}>del rango seleccionado</Texto>
    </View>
  );
}
