import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Tarjeta } from '@/components/ui/basicos';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';

/**
 * Código para la firma del supervisor. Es el mismo enlace que entrega la web al terminar
 * un checklist: el supervisor lo escanea con su teléfono, revisa el registro y firma.
 */
export function QrSupervisor({ url }: { url: string }) {
  return (
    <Tarjeta>
      <View style={{ alignItems: 'center', gap: Espacio.md }}>
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Texto variante="destacado">Firma del supervisor</Texto>
          <Texto variante="secundario" style={{ textAlign: 'center' }}>
            Pida al supervisor que escanee este código con su teléfono para revisar y firmar el checklist.
          </Texto>
        </View>
        {/* Fondo blanco fijo: un QR necesita contraste también en modo oscuro. */}
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel="Código QR para la firma del supervisor"
          style={{ padding: Espacio.md, backgroundColor: '#ffffff', borderRadius: Radio.md }}>
          <QRCode value={url} size={196} ecl="M" />
        </View>
      </View>
    </Tarjeta>
  );
}
