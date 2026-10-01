import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { memo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Miniatura } from '@/components/incidentes';
import { Etiqueta } from '@/components/ui/basicos';
import type { NombreIcono } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { coloresDeTono, Espacio, Fuentes, Radio, TactilMinimo, type Tono } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fechaCorta } from '@/lib/formato';
import { estadoDocumento, ETIQUETA_DOCUMENTO } from '@/lib/vehiculos';
import type { DocumentoVehiculo, ItemPlantilla, Respuesta, RespuestaItem } from '@/types';

type Props = {
  numero: number;
  item: ItemPlantilla;
  respuesta: RespuestaItem;
  /** Documento del vehículo que respalda el ítem (solo ítems de clase DOCUMENTO). */
  documento: DocumentoVehiculo | null;
  /** Marca el ítem como pendiente tras intentar enviar sin responderlo. */
  falta: boolean;
  /** La foto de este ítem se está procesando. */
  procesandoFoto: boolean;
  // Reciben el ítem para que el formulario pase siempre las mismas funciones: así, al
  // responder uno, solo se vuelve a dibujar esa tarjeta y no las demás de la lista.
  onResponder: (itemId: number, respuesta: Respuesta) => void;
  onObservacion: (itemId: number, texto: string) => void;
  onFoto: (item: ItemPlantilla) => void;
};

export const TarjetaItem = memo(function TarjetaItem({
  numero,
  item,
  respuesta,
  documento,
  falta,
  procesandoFoto,
  onResponder,
  onObservacion,
  onFoto,
}: Props) {
  const tema = useTheme();
  const [verDescripcion, setVerDescripcion] = useState(false);
  const [verObservacion, setVerObservacion] = useState(respuesta.observaciones.length > 0);

  const noAplica = respuesta.respuesta === 'no_aplica';

  function responder(valor: Exclude<Respuesta, null>) {
    Haptics.selectionAsync().catch(() => {});

    // Tocar la opción ya elegida la deja sin responder.
    const nueva = respuesta.respuesta === valor ? null : valor;

    onResponder(item.id, nueva);

    if (nueva === 'no_cumple') setVerObservacion(true);
  }

  const bordeEstado = falta
    ? tema.danger
    : noAplica
      ? tema.borderStrong
      : respuesta.respuesta === 'cumple' || (item.clase === 'FOTO' && respuesta.foto)
        ? tema.success
        : respuesta.respuesta === 'no_cumple'
          ? tema.danger
          : tema.border;

  return (
    <View style={[estilos.tarjeta, { backgroundColor: tema.surface, borderColor: tema.border, borderLeftColor: bordeEstado }]}>
      <View style={estilos.cabecera}>
        <Texto variante="secundarioMedio" color="tenue" style={{ minWidth: 22 }}>
          {numero}
        </Texto>
        <View style={{ flex: 1, gap: 4 }}>
          <Texto variante="cuerpoMedio" style={noAplica && { color: tema.textMuted }}>
            {item.nombre}
          </Texto>
          {verDescripcion && item.descripcion ? <Texto variante="secundario">{item.descripcion}</Texto> : null}
          {falta ? (
            <Texto variante="secundario" style={{ color: tema.danger }}>
              Falta responder este ítem
            </Texto>
          ) : null}
        </View>
        {item.descripcion ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={verDescripcion ? 'Ocultar descripción' : 'Ver descripción'}
            hitSlop={12}
            onPress={() => setVerDescripcion((v) => !v)}>
            <Ionicons name={verDescripcion ? 'information-circle' : 'information-circle-outline'} size={22} color={tema.info} />
          </Pressable>
        ) : null}
      </View>

      {item.clase === 'SI_NO' ? (
        <View style={estilos.opciones}>
          <Opcion texto="Cumple" icono="checkmark" tono="success" activa={respuesta.respuesta === 'cumple'} onPress={() => responder('cumple')} />
          <Opcion texto="No cumple" icono="close" tono="danger" activa={respuesta.respuesta === 'no_cumple'} onPress={() => responder('no_cumple')} />
          <Opcion texto="N/A" tono="neutral" activa={noAplica} onPress={() => responder('no_aplica')} estrecha />
        </View>
      ) : null}

      {item.clase === 'FOTO' ? (
        <View style={estilos.opciones}>
          {respuesta.foto && !noAplica ? <Miniatura uri={respuesta.foto} tamano={TactilMinimo} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={respuesta.foto ? 'Repetir foto' : 'Tomar foto'}
            disabled={procesandoFoto}
            onPress={() => onFoto(item)}
            style={({ pressed }) => [
              estilos.opcion,
              {
                flex: 1,
                borderColor: respuesta.foto && !noAplica ? tema.success : tema.tint,
                backgroundColor: pressed ? tema.primarySoft : respuesta.foto && !noAplica ? tema.successSoft : tema.surface,
              },
            ]}>
            {procesandoFoto ? (
              <ActivityIndicator color={tema.tint} />
            ) : (
              <>
                <Ionicons
                  name={respuesta.foto && !noAplica ? 'checkmark-circle' : 'camera-outline'}
                  size={20}
                  color={respuesta.foto && !noAplica ? tema.success : tema.tint}
                />
                <Texto variante="secundarioMedio" style={{ color: respuesta.foto && !noAplica ? tema.success : tema.tint }}>
                  {respuesta.foto && !noAplica ? 'Foto lista · Repetir' : 'Tomar foto'}
                </Texto>
              </>
            )}
          </Pressable>
          <Opcion texto="N/A" tono="neutral" activa={noAplica} onPress={() => responder('no_aplica')} estrecha />
        </View>
      ) : null}

      {item.clase === 'DOCUMENTO' ? (
        <View style={estilos.opciones}>
          <View style={{ flex: 1, gap: 4 }}>
            <EstadoDeDocumento documento={documento} />
            <Texto variante="secundario" color="tenue">
              Se verifica automáticamente
            </Texto>
          </View>
          <Opcion texto="N/A" tono="neutral" activa={noAplica} onPress={() => responder('no_aplica')} estrecha />
        </View>
      ) : null}

      {!noAplica ? (
        verObservacion ? (
          <TextInput
            value={respuesta.observaciones}
            onChangeText={(texto) => onObservacion(item.id, texto)}
            placeholder="Observaciones (opcional)"
            placeholderTextColor={tema.textMuted}
            selectionColor={tema.tint}
            multiline
            maxLength={2000}
            accessibilityLabel={`Observaciones de ${item.nombre}`}
            style={[estilos.observacion, { color: tema.text, borderColor: tema.borderStrong, backgroundColor: tema.surfaceAlt }]}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setVerObservacion(true)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}>
            <Ionicons name="create-outline" size={15} color={tema.textSecondary} />
            <Texto variante="secundario">Agregar observación</Texto>
          </Pressable>
        )
      ) : null}
    </View>
  );
});

/** Explica las tres respuestas posibles; va una sola vez, sobre la lista de ítems. */
export function LeyendaRespuestas() {
  const tema = useTheme();

  const filas: { texto: string; icono?: NombreIcono; tono: Tono; explicacion: string }[] = [
    { texto: 'Cumple', icono: 'checkmark', tono: 'success', explicacion: 'Está en buen estado y funciona.' },
    { texto: 'No cumple', icono: 'close', tono: 'danger', explicacion: 'Tiene una falla, daño o falta. Agregue una observación.' },
    { texto: 'N/A', tono: 'neutral', explicacion: 'No aplica: este vehículo no lo tiene o no corresponde revisarlo.' },
  ];

  return (
    <View
      accessibilityRole="summary"
      style={[estilos.leyenda, { backgroundColor: tema.surfaceAlt, borderColor: tema.border }]}>
      <Texto variante="rotulo" color="tenue">
        Cómo responder
      </Texto>
      {filas.map((fila) => {
        const c = coloresDeTono(tema, fila.tono);

        return (
          <View key={fila.texto} style={estilos.leyendaFila}>
            <View style={[estilos.leyendaMuestra, { backgroundColor: c.fondo, borderColor: c.texto }]}>
              {fila.icono ? <Ionicons name={fila.icono} size={14} color={c.texto} /> : null}
              <Texto style={{ fontFamily: Fuentes.semibold, fontSize: 12, color: c.texto }}>{fila.texto}</Texto>
            </View>
            <Texto variante="secundario" style={{ flex: 1 }}>
              {fila.explicacion}
            </Texto>
          </View>
        );
      })}
    </View>
  );
}

function EstadoDeDocumento({ documento }: { documento: DocumentoVehiculo | null }) {
  if (!documento) return <Etiqueta texto="Sin documento" tono="danger" icono="close-circle" />;

  const estado = estadoDocumento(documento);
  const vigente = estado === 'activo';

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Espacio.sm }}>
      <Etiqueta
        texto={ETIQUETA_DOCUMENTO[estado].texto}
        tono={vigente ? 'success' : 'danger'}
        icono={vigente ? 'checkmark-circle' : 'close-circle'}
      />
      {documento.fecha_termino ? <Texto variante="secundario">Vence el {fechaCorta(documento.fecha_termino)}</Texto> : null}
    </View>
  );
}

function Opcion({
  texto,
  icono,
  tono,
  activa,
  onPress,
  estrecha = false,
}: {
  texto: string;
  icono?: NombreIcono;
  tono: Tono;
  activa: boolean;
  onPress: () => void;
  estrecha?: boolean;
}) {
  const tema = useTheme();
  const c = coloresDeTono(tema, tono);

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={texto === 'N/A' ? 'No aplica' : texto}
      accessibilityState={{ selected: activa }}
      onPress={onPress}
      style={[
        estilos.opcion,
        {
          flex: estrecha ? 0 : 1,
          minWidth: estrecha ? 64 : undefined,
          backgroundColor: activa ? c.fondo : tema.surface,
          borderColor: activa ? c.texto : tema.borderStrong,
          borderWidth: activa ? 1.5 : 1,
        },
      ]}>
      {icono ? <Ionicons name={icono} size={18} color={activa ? c.texto : tema.textMuted} /> : null}
      <Texto
        style={{
          fontFamily: activa ? Fuentes.semibold : Fuentes.medium,
          fontSize: 14,
          color: activa ? c.texto : tema.textSecondary,
        }}>
        {texto}
      </Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    padding: Espacio.md,
    borderRadius: Radio.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 4,
    gap: Espacio.md,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Espacio.sm,
  },
  opciones: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espacio.sm,
  },
  opcion: {
    minHeight: TactilMinimo,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: Radio.sm,
    borderWidth: 1,
  },
  leyenda: {
    padding: Espacio.md,
    borderRadius: Radio.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Espacio.sm,
  },
  leyendaFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espacio.md,
  },
  leyendaMuestra: {
    width: 104,
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: Radio.sm,
    borderWidth: 1,
  },
  observacion: {
    minHeight: 64,
    borderWidth: 1,
    borderRadius: Radio.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: Fuentes.regular,
    fontSize: 15,
    textAlignVertical: 'top',
  },
});
