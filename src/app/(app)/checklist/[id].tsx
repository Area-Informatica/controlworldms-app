import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScrollConIndicador } from '@/components/ui/desplazamiento';
import { QrSupervisor } from '@/components/checklist/qr-supervisor';
import { Miniatura, TarjetaIncidente } from '@/components/incidentes';
import { AnilloProgreso, Aviso, Cargando, Chip, Dato, EstadoVacio, Etiqueta, Patente, Separador, Tarjeta, TituloSeccion } from '@/components/ui/basicos';
import { BotonIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio, Radio } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fechaHora, km } from '@/lib/formato';
import { useChecklistDetalle } from '@/lib/historial';
import { abrirChecklist, useEstadoPdf } from '@/lib/pdf';
import { descripcionVehiculo, etiquetaRegistro, tonoCumplimiento } from '@/lib/vehiculos';
import type { ItemRegistro } from '@/types';

type Filtro = 'todos' | 'no_cumplen';

export default function DetalleChecklist() {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { detalle, cargando, error, desdeCache, recargar } = useChecklistDetalle(id);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [refrescando, setRefrescando] = useState(false);
  // Se consulta con el id aunque el detalle todavía no cargue: un hook no puede ir tras un return.
  const estadoPdf = useEstadoPdf({ id, actualizado_en: detalle?.actualizado_en ?? null });

  if (!detalle) {
    return cargando ? (
      <Cargando />
    ) : (
      <EstadoVacio
        icono="cloud-offline-outline"
        titulo="No se pudo cargar"
        mensaje={error ?? 'Revise su conexión e intente nuevamente.'}
        accion={{ titulo: 'Reintentar', icono: 'refresh', onPress: recargar }}
      />
    );
  }

  const estado = etiquetaRegistro(detalle.estado, detalle.firma_pendiente);
  const noCumplen = detalle.items.filter((i) => !i.cumple && !i.no_aplica);
  const visibles = filtro === 'no_cumplen' ? noCumplen : detalle.items;

  return (
    <ScrollConIndicador
      style={{ flex: 1, backgroundColor: tema.background }}
      contentContainerStyle={{ padding: Espacio.lg, paddingBottom: insets.bottom + Espacio.xxxl, gap: Espacio.xl }}
      refreshControl={
        <RefreshControl
          refreshing={refrescando}
          tintColor={tema.tint}
          colors={[tema.tint]}
          onRefresh={async () => {
            setRefrescando(true);
            await recargar();
            setRefrescando(false);
          }}
        />
      }>
      <Stack.Screen
        options={{
          title: `Checklist #${detalle.id}`,
          headerRight: () => (
            <BotonIcono
              icono={estadoPdf === 'descargando' ? 'hourglass-outline' : estadoPdf === 'guardado' ? 'document-text' : 'download-outline'}
              etiqueta={estadoPdf === 'guardado' ? 'Abrir PDF' : 'Descargar PDF'}
              color={tema.tint}
              onPress={() => abrirChecklist(detalle, `Checklist ${detalle.vehiculo.patente ?? ''} #${detalle.id}`)}
            />
          ),
        }}
      />

      {desdeCache ? (
        <Aviso tono="warning" icono="cloud-offline-outline">
          Sin conexión. Se muestra la última versión guardada; las fotos pueden no cargar.
        </Aviso>
      ) : null}

      <Tarjeta>
        <View style={{ gap: Espacio.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.lg }}>
            <AnilloProgreso porcentaje={detalle.porcentaje} tono={tonoCumplimiento(detalle.porcentaje)} tamano={72} grosor={7} />
            <View style={{ flex: 1, gap: 6 }}>
              <Patente valor={detalle.vehiculo.patente ?? '—'} tamano="grande" />
              <Texto variante="secundario">{descripcionVehiculo(detalle.vehiculo) || 'Vehículo'}</Texto>
              <Etiqueta texto={estado.texto} tono={estado.tono} />
            </View>
          </View>

          <View style={{ flexDirection: 'row' }}>
            <Cifra valor={detalle.cumplen} rotulo="Cumplen" color={tema.success} />
            <Cifra valor={detalle.no_cumplen} rotulo="No cumplen" color={tema.danger} />
            <Cifra valor={detalle.no_aplica} rotulo="No aplica" color={tema.textSecondary} />
            <Cifra valor={detalle.incidentes} rotulo="Incidentes" color={tema.warning} />
          </View>

          <Separador />

          <View style={estilos.datos}>
            <Dato rotulo="Plantilla" valor={detalle.plantilla ?? '—'} style={{ width: '100%' }} />
            <Dato rotulo="Realizado" valor={fechaHora(detalle.fecha)} style={estilos.dato} />
            <Dato rotulo="Kilometraje" valor={km(detalle.kilometraje)} style={estilos.dato} />
            <Dato rotulo="Realizado por" valor={detalle.usuario ?? '—'} style={estilos.dato} />
            <Dato rotulo="Supervisor" valor={detalle.supervisor ?? 'Sin revisar'} style={estilos.dato} />
          </View>
        </View>
      </Tarjeta>

      {detalle.estado === 'RECHAZADO' && detalle.motivo_rechazo ? (
        <Aviso tono="danger" icono="close-circle" titulo="Motivo del rechazo">
          {detalle.motivo_rechazo}
        </Aviso>
      ) : null}

      {detalle.observaciones_supervisor ? (
        <Aviso tono="info" icono="chatbubble-ellipses-outline" titulo="Observaciones del supervisor">
          {detalle.observaciones_supervisor}
        </Aviso>
      ) : null}

      {detalle.url_firma_supervisor && detalle.estado === 'PENDIENTE' ? <QrSupervisor url={detalle.url_firma_supervisor} /> : null}

      <View style={{ gap: Espacio.md }}>
        <TituloSeccion titulo="Ítems" />
        <View style={{ flexDirection: 'row', gap: Espacio.sm }}>
          <Chip texto={`Todos (${detalle.items.length})`} activo={filtro === 'todos'} onPress={() => setFiltro('todos')} />
          <Chip texto={`No cumplen (${noCumplen.length})`} tono="danger" activo={filtro === 'no_cumplen'} onPress={() => setFiltro('no_cumplen')} />
        </View>

        {visibles.length === 0 ? (
          <Tarjeta>
            <Texto variante="secundario">Todos los ítems aplicables cumplen.</Texto>
          </Tarjeta>
        ) : (
          <Tarjeta relleno={0}>
            {visibles.map((item, indice) => (
              <View key={item.id}>
                {indice > 0 ? <Separador /> : null}
                <FilaItem item={item} />
              </View>
            ))}
          </Tarjeta>
        )}
      </View>

      {detalle.incidentes_detalle.length > 0 ? (
        <View style={{ gap: Espacio.md }}>
          <TituloSeccion titulo={`Incidentes reportados (${detalle.incidentes_detalle.length})`} />
          {detalle.incidentes_detalle.map((incidente) => (
            <TarjetaIncidente key={incidente.id} incidente={incidente} />
          ))}
        </View>
      ) : null}

      {detalle.foto_vehiculo_supervisor_url ? (
        <View style={{ gap: Espacio.md }}>
          <TituloSeccion titulo="Foto del supervisor" />
          <Image
            source={{ uri: detalle.foto_vehiculo_supervisor_url }}
            style={[estilos.fotoSupervisor, { backgroundColor: tema.neutralSoft }]}
            contentFit="cover"
            transition={150}
          />
        </View>
      ) : null}

      <View style={{ gap: Espacio.md }}>
        <TituloSeccion titulo="Firmas" />
        <View style={{ flexDirection: 'row', gap: Espacio.md }}>
          <Firma titulo="Conductor" nombre={detalle.usuario} url={detalle.firma_usuario_url} />
          <Firma titulo="Supervisor" nombre={detalle.supervisor} url={detalle.firma_supervisor_url} />
        </View>
      </View>
    </ScrollConIndicador>
  );
}

function FilaItem({ item }: { item: ItemRegistro }) {
  const tema = useTheme();

  const estado = item.no_aplica
    ? { icono: 'remove-circle' as const, color: tema.textMuted, texto: 'No aplica' }
    : item.cumple
      ? { icono: 'checkmark-circle' as const, color: tema.success, texto: 'Cumple' }
      : { icono: 'close-circle' as const, color: tema.danger, texto: 'No cumple' };

  return (
    <View style={estilos.item} accessible accessibilityLabel={`${item.nombre}: ${estado.texto}${item.observaciones ? `. ${item.observaciones}` : ''}`}>
      <Ionicons name={estado.icono} size={22} color={estado.color} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, gap: 4 }}>
        <Texto variante="cuerpoMedio" style={item.no_aplica && { color: tema.textMuted }}>
          {item.nombre}
        </Texto>
        {item.observaciones ? <Texto variante="secundario">{item.observaciones}</Texto> : null}
        {item.adjuntos.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espacio.sm, marginTop: 2 }}>
            {item.adjuntos.map((uri) => (
              <Miniatura key={uri} uri={uri} tamano={72} etiqueta={`Ver foto de ${item.nombre}`} />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Firma({ titulo, nombre, url }: { titulo: string; nombre: string | null; url: string | null }) {
  const tema = useTheme();

  return (
    <View style={[estilos.firma, { backgroundColor: tema.surface, borderColor: tema.border }]}>
      <Texto variante="rotulo" color="tenue">
        {titulo}
      </Texto>
      {/* La firma es tinta oscura: siempre sobre blanco para que se lea en modo oscuro. */}
      <View style={estilos.firmaImagen}>
        {url ? (
          <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="contain" transition={150} />
        ) : (
          <Texto variante="secundario" style={{ color: '#94a3b8' }}>
            Sin firma
          </Texto>
        )}
      </View>
      <Texto variante="secundarioMedio" numberOfLines={1}>
        {nombre ?? 'Pendiente'}
      </Texto>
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
  datos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: Espacio.lg,
  },
  dato: {
    width: '50%',
    paddingRight: Espacio.sm,
  },
  item: {
    flexDirection: 'row',
    gap: Espacio.md,
    padding: Espacio.lg,
  },
  fotoSupervisor: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radio.lg,
  },
  firma: {
    flex: 1,
    padding: Espacio.md,
    borderRadius: Radio.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Espacio.sm,
  },
  firmaImagen: {
    height: 84,
    borderRadius: Radio.sm,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
