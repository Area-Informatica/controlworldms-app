import { Image } from 'expo-image';
import { View } from 'react-native';

import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function CamaraDemostracion() {
  const tema = useTheme();
  return (
    <View style={{ flex: 1, gap: Espacio.xs, minHeight: 0 }}>
      <Image
        source={require('../../assets/images/camara-demostracion.jpg')}
        contentFit="cover"
        style={{ flex: 1, borderRadius: Radio.sm, backgroundColor: tema.surfaceAlt }}
        accessible
        accessibilityLabel="Vista de muestra de un patio industrial"
      />
      <Texto variante="secundario">Imagen de demostración</Texto>
    </View>
  );
}
