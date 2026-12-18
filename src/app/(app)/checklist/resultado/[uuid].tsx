import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Alert, BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScrollConIndicador } from '@/components/ui/desplazamiento';
import { QrSupervisor } from '@/components/checklist/qr-supervisor';
import { AnilloProgreso, Aviso, EstadoVacio, Patente, Tarjeta } from '@/components/ui/basicos';
import { Boton, type NombreIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { coloresDeTono, Espacio, type Tono } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { descartar, reintentar, sincronizar, useCola, usePendiente } from '@/lib/cola';
import { fechaHora } from '@/lib/formato';
import { useEnLinea } from '@/lib/red';
import { tonoCumplimiento } from '@/lib/vehiculos';

/**
 * Qué pasó con un checklist recién terminado (o uno que sigue en el teléfono):
 * enviándose, enviado, guardado a la espera de conexión, o rechazado por el servidor.
 */
export default function ResultadoChecklist() {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const enLinea = useEnLinea();
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const item = usePendiente(uuid);
  const { sincronizando } = useCola();

  function volverAlInicio() {
    router.dismissAll();
  }

  // En Android, "atrás" lleva al inicio en vez de al formulario que ya se envió.
  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      router.dismissAll();
      return true;
    });

    return () => suscripcion.remove();
  }, []);

  if (!item) {
    return (
      <View style={{ flex: 1, backgroundColor: tema.background, paddingTop: insets.top }}>
        <EstadoVacio
          icono="checkmark-done-outline"
          titulo="Checklist enviado"
          mensaje="Este checklist ya no está en el teléfono. Puede verlo en su historial."
          accion={{ titulo: 'Volver al inicio', onPress: volverAlInicio }}
        />
      </View>
    );
  }

  const enviando = item.estado === 'enviando' || (item.estado === 'pendiente' && sincronizando);

  const vista: { icono: NombreIcono; tono: Tono; titulo: string; mensaje: string } = enviando
    ? { icono: 'cloud-upload', tono: 'info', titulo: 'Enviando checklist…', mensaje: 'No cierre la aplicación. Puede tardar si hay fotos y la señal es débil.' }
    : item.estado === 'enviado'
      ? { icono: 'checkmark-circle', tono: 'success', titulo: 'Checklist enviado', mensaje: 'Quedó registrado en la plataforma.' }
      : item.estado === 'error'
        ? { icono: 'alert-circle', tono: 'danger', titulo: 'No se pudo enviar', mensaje: item.ultimo_error ?? 'El servidor no aceptó el checklist.' }
        : {
            icono: 'cloud-offline',
            tono: 'warning',
            titulo: 'Guardado en el teléfono',
            mensaje: enLinea
              ? 'Aún no se pudo enviar. Se reintentará automáticamente; no necesita repetirlo.'
              : 'No hay conexión. Se enviará automáticamente cuando vuelva la señal; no necesita repetirlo.',
          };

  const color = coloresDeTono(tema, vista.tono);

  function confirmarDescarte() {
    Alert.alert('Descartar checklist', 'Se eliminará del teléfono y no se enviará. Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Descartar',
        style: 'destructive',
        onPress: async () => {
          await descartar(item!.uuid);
          volverAlInicio();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      <ScrollConIndicador
        contentContainerStyle={{
          paddingTop: insets.top + Espacio.xxxl,
          paddingHorizontal: Espacio.lg,
          paddingBottom: Espacio.xxl,
          gap: Espacio.xl,
        }}>
        <View style={{ alignItems: 'center', gap: Espacio.md }} accessibilityLiveRegion="polite">
          <View style={[estilos.insignia, { backgroundColor: color.fondo }]}>
            {enviando ? <ActivityIndicator size="large" color={color.texto} /> : <Ionicons name={vista.icono} size={52} color={color.texto} />}
          </View>
          <Texto variante="titulo" style={{ textAlign: 'center' }}>
            {vista.titulo}
          </Texto>
          <Texto color="secundario" style={{ textAlign: 'center' }}>
            {vista.mensaje}
          </Texto>
        </View>

        <Tarjeta>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.lg }}>
            <AnilloProgreso porcentaje={item.resumen.porcentaje} tono={tonoCumplimiento(item.resumen.porcentaje)} tamano={64} />
            <View style={{ flex: 1, gap: 4 }}>
              <Patente valor={item.patente} />
              <Texto variante="secundario" numberOfLines={1}>
                {item.plantilla}
              </Texto>
              <Texto variante="secundario" color="tenue">
                {fechaHora(item.realizado_en)}
              </Texto>
            </View>
          </View>
          <View style={estilos.cifras}>
            <Cifra valor={item.resumen.cumplen} rotulo="Cumplen" color={tema.success} />
            <Cifra valor={item.resumen.no_cumplen} rotulo="No cumplen" color={tema.danger} />
            <Cifra valor={item.resumen.no_aplica} rotulo="No aplica" color={tema.textSecondary} />
            <Cifra valor={item.resumen.incidentes} rotulo="Incidentes" color={tema.warning} />
          </View>
        </Tarjeta>

        {item.estado === 'enviado' && item.url_firma_supervisor ? <QrSupervisor url={item.url_firma_supervisor} /> : null}

        {item.estado === 'pendiente' && !enviando ? (
          <Aviso tono="info" icono="information-circle-outline">
            El checklist cuenta con la fecha y hora en que lo terminó, aunque se envíe más tarde.
          </Aviso>
        ) : null}
      </ScrollConIndicador>

      <View style={[estilos.pie, { paddingBottom: insets.bottom + Espacio.md, backgroundColor: tema.background }]}>
        {item.estado === 'enviado' && item.registro_id ? (
          <Boton
            titulo="Ver detalle"
            icono="document-text-outline"
            variante="secundario"
            ancho
            onPress={() => router.replace(`/checklist/${item.registro_id}`)}
          />
        ) : null}

        {item.estado === 'pendiente' && !enviando ? (
          <Boton titulo="Reintentar ahora" icono="refresh" variante="secundario" ancho deshabilitado={!enLinea} onPress={() => sincronizar()} />
        ) : null}

        {item.estado === 'error' ? (
          <>
            <Boton titulo="Reintentar envío" icono="refresh" ancho onPress={() => reintentar(item.uuid)} />
            <Boton titulo="Descartar checklist" icono="trash-outline" variante="peligro" ancho onPress={confirmarDescarte} />
          </>
        ) : null}

        <Boton
          titulo="Volver al inicio"
          tamano="grande"
          variante={item.estado === 'error' ? 'secundario' : 'primario'}
          ancho
          onPress={volverAlInicio}
        />
      </View>
    </View>
  );
}

function Cifra({ valor, rotulo, color }: { valor: number; rotulo: string; color: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Texto variante="subtitulo" style={{ color }}>
        {valor}
      </Texto>
      <Texto variante="secundario" style={{ fontSize: 11 }} numberOfLines={1}>
        {rotulo}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  insignia: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cifras: {
    flexDirection: 'row',
    marginTop: Espacio.lg,
  },
  pie: {
    paddingTop: Espacio.md,
    paddingHorizontal: Espacio.lg,
    gap: Espacio.sm,
  },
});
