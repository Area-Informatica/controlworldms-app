import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Etiqueta } from '@/components/ui/basicos';
import { BotonIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { coloresDeTono, Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fechaCorta } from '@/lib/formato';
import { ETIQUETA_SEVERIDAD, TONO_SEVERIDAD } from '@/lib/vehiculos';
import type { Incidente, Severidad } from '@/types';

/** Imagen a pantalla completa (fotos de evidencia, firmas). */
export function VisorImagen({ uri, onCerrar }: { uri: string | null; onCerrar: () => void }) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={uri !== null} transparent animationType="fade" onRequestClose={onCerrar} statusBarTranslucent>
      <View style={estilos.visor}>
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="contain" /> : null}
        <View style={{ position: 'absolute', top: insets.top + Espacio.sm, right: Espacio.lg }}>
          <BotonIcono icono="close" etiqueta="Cerrar imagen" color="#ffffff" fondo="rgba(0,0,0,0.55)" onPress={onCerrar} />
        </View>
      </View>
    </Modal>
  );
}

/** Miniatura que abre la imagen completa al tocarla. */
export function Miniatura({ uri, tamano = 64, etiqueta = 'Ver foto' }: { uri: string; tamano?: number; etiqueta?: string }) {
  const tema = useTheme();
  const [abierta, setAbierta] = useState(false);

  return (
    <>
      <Pressable accessibilityRole="imagebutton" accessibilityLabel={etiqueta} onPress={() => setAbierta(true)}>
        <Image
          source={{ uri }}
          style={{ width: tamano, height: tamano, borderRadius: Radio.sm, backgroundColor: tema.neutralSoft }}
          contentFit="cover"
          transition={150}
        />
      </Pressable>
      <VisorImagen uri={abierta ? uri : null} onCerrar={() => setAbierta(false)} />
    </>
  );
}

/** Incidente ya registrado en el servidor (abierto en el vehículo o reportado en un checklist). */
export function TarjetaIncidente({ incidente }: { incidente: Incidente }) {
  const tema = useTheme();
  const tono = TONO_SEVERIDAD[incidente.severidad] ?? 'neutral';
  const c = coloresDeTono(tema, tono);

  return (
    <View style={[estilos.incidente, { backgroundColor: tema.surface, borderColor: tema.border, borderLeftColor: c.texto }]}>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <Texto variante="cuerpoMedio">{incidente.tipo_label}</Texto>
          <Etiqueta texto={ETIQUETA_SEVERIDAD[incidente.severidad as Severidad] ?? incidente.severidad} tono={tono} />
          <Etiqueta texto={incidente.estado_label} tono="neutral" />
        </View>
        <Texto variante="secundario">{incidente.descripcion}</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.md }}>
          {incidente.ubicacion ? <Meta icono="location-outline" texto={incidente.ubicacion} /> : null}
          <Meta icono="calendar-outline" texto={fechaCorta(incidente.fecha_reporte)} />
          {incidente.usuario ? <Meta icono="person-outline" texto={incidente.usuario} /> : null}
        </View>
      </View>
      {incidente.foto_url ? <Miniatura uri={incidente.foto_url} etiqueta="Ver foto del incidente" /> : null}
    </View>
  );
}

function Meta({ icono, texto }: { icono: React.ComponentProps<typeof Ionicons>['name']; texto: string }) {
  const tema = useTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={icono} size={13} color={tema.textMuted} />
      <Texto variante="secundario" color="tenue">
        {texto}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  visor: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.94)',
  },
  incidente: {
    flexDirection: 'row',
    gap: Espacio.md,
    padding: Espacio.md,
    borderRadius: Radio.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 4,
  },
});
