import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

/**
 * Isotipo de la app: una lista de verificación. Es el mismo dibujo del ícono
 * (scripts/generar-iconos.mjs); si la empresa entrega su logo, se reemplaza acá y allá.
 */
export function Marca({ tamano = 76 }: { tamano?: number }) {
  return (
    <View
      style={{
        width: tamano,
        height: tamano,
        borderRadius: tamano * 0.28,
        backgroundColor: 'rgba(255,255,255,0.16)',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Svg width={tamano * 0.62} height={tamano * 0.62} viewBox="0 0 64 64">
        <Rect x="10" y="8" width="44" height="50" rx="8" fill="#ffffff" />
        <Rect x="22" y="3" width="20" height="11" rx="5" fill="#ffffff" stroke="#00796e" strokeWidth="3" />
        <Path d="M19 27l4 4 7-8" stroke="#009486" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M36 28h10" stroke="#99dfdb" strokeWidth="4" strokeLinecap="round" />
        <Path d="M19 43l4 4 7-8" stroke="#009486" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M36 44h10" stroke="#99dfdb" strokeWidth="4" strokeLinecap="round" />
      </Svg>
    </View>
  );
}
