import { Image } from 'expo-image';
import { View } from 'react-native';

import { Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function CamaraDemostracion() {
  const tema = useTheme();
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <Image
        source={require('../../assets/images/camara-demostracion.jpg')}
        contentFit="cover"
        style={{ flex: 1, borderRadius: Radio.sm, backgroundColor: tema.surfaceAlt }}
        accessible
        accessibilityLabel="Vista de un patio industrial"
      />
    </View>
  );
}
