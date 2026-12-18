import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScrollConIndicador } from '@/components/ui/desplazamiento';
import { TarjetaIncidente } from '@/components/incidentes';
import { Aviso, Cargando, Dato, EstadoVacio, Etiqueta, Patente, Separador, Tarjeta, TituloSeccion } from '@/components/ui/basicos';
import { Boton } from '@/components/ui/boton';
import { Texto } from '@/components/ui/texto';
import { Espacio, sombra } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api';
import { plantillasPara, refrescarVehiculo, useCatalogo, useVehiculo } from '@/lib/catalogo';
import { abrirPdf, estaDescargado, obtenerDocumento } from '@/lib/documentos';
import { useEscaneoVigente } from '@/lib/escaneo';
import { fechaCorta, km } from '@/lib/formato';
import { useEnLinea } from '@/lib/red';
import { descripcionVehiculo, estadoDocumento, ETIQUETA_DOCUMENTO, resumenDocumentos } from '@/lib/vehiculos';
import type { DocumentoVehiculo } from '@/types';

export default function FichaVehiculo() {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const enLinea = useEnLinea();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { catalogo, iniciando } = useCatalogo();
  const vehiculo = useVehiculo(id);
  const escaneado = useEscaneoVigente(id);

  const [refrescando, setRefrescando] = useState(false);
  /** Documento que se está descargando ('todos' al bajar la carpeta completa). */
  const [bajando, setBajando] = useState<number | 'todos' | null>(null);
  // Cambia tras cada descarga para volver a leer del disco cuáles están guardados.
  const [, setVersion] = useState(0);

  async function refrescar() {
    setRefrescando(true);
    await refrescarVehiculo(id).catch(() => {});
    setRefrescando(false);
  }

  // Al abrir la ficha se piden los datos al día (documentos renovados, incidentes nuevos).
  useEffect(() => {
    refrescarVehiculo(id).catch(() => {});
  }, [id]);

  if (!vehiculo) {
    return iniciando ? (
      <Cargando />
    ) : (
      <EstadoVacio
        icono="car-outline"
        titulo="Vehículo no disponible"
        mensaje="No está en los datos descargados. Conéctese a internet y vuelva a intentarlo."
        accion={{ titulo: 'Reintentar', icono: 'refresh', onPress: refrescar }}
      />
    );
  }

  const plantillas = plantillasPara(catalogo, vehiculo);
  const resumen = resumenDocumentos(vehiculo);
  const conArchivo = vehiculo.documentos.filter((d) => d.id !== null && d.tiene_archivo);
  const sinDescargar = conArchivo.filter((d) => !estaDescargado(d));

  async function abrir(doc: DocumentoVehiculo) {
    if (bajando !== null) return;

    setBajando(doc.id);

    try {
      const archivo = await obtenerDocumento(id, doc);

      setVersion((v) => v + 1);
      await abrirPdf(archivo, doc.nombre);
    } catch (error) {
      Alert.alert('No se pudo abrir', error instanceof ApiError ? error.message : 'Ocurrió un problema al abrir el documento.');
    } finally {
      setBajando(null);
    }
  }

  async function descargarTodos() {
    setBajando('todos');

    let fallidos = 0;

    for (const doc of sinDescargar) {
      await obtenerDocumento(id, doc).catch(() => fallidos++);
    }

    setVersion((v) => v + 1);
    setBajando(null);

    if (fallidos > 0) {
      Alert.alert('Descarga incompleta', `No se ${fallidos === 1 ? 'pudo descargar 1 documento' : `pudieron descargar ${fallidos} documentos`}. Revise su conexión.`);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      <Stack.Screen options={{ title: vehiculo.patente }} />

      <ScrollConIndicador
        contentContainerStyle={{ padding: Espacio.lg, paddingBottom: 120 + insets.bottom, gap: Espacio.xl }}
        refreshControl={
          <RefreshControl refreshing={refrescando} tintColor={tema.tint} colors={[tema.tint]} onRefresh={refrescar} />
        }>
        <Tarjeta>
          <View style={{ gap: Espacio.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espacio.md }}>
              <View style={[estilos.iconoVehiculo, { backgroundColor: tema.primarySoft }]}>
                <Ionicons name="car-sport" size={28} color={tema.tint} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Patente valor={vehiculo.patente} tamano="grande" />
                <Texto variante="cuerpoMedio">{descripcionVehiculo(vehiculo) || 'Vehículo'}</Texto>
              </View>
              {vehiculo.status !== 'ACTIVO' ? <Etiqueta texto={vehiculo.status} tono="warning" /> : null}
            </View>

            <Separador />

            <View style={estilos.datos}>
              <Dato rotulo="Tipo" valor={vehiculo.tipo_vehiculo ?? '—'} style={estilos.dato} />
              <Dato rotulo="Centro de costo" valor={vehiculo.centro_costo ?? '—'} style={estilos.dato} />
              <Dato rotulo="Kilometraje" valor={km(vehiculo.kilometraje)} style={estilos.dato} />
              <Dato
                rotulo="Próx. mantención"
                valor={vehiculo.kilometraje_proxima_mantencion ? km(vehiculo.kilometraje_proxima_mantencion) : '—'}
                style={estilos.dato}
              />
              <Dato
                rotulo="Últ. mantención"
                valor={vehiculo.fecha_ultima_mantencion ? fechaCorta(vehiculo.fecha_ultima_mantencion) : 'Sin registro'}
                style={estilos.dato}
              />
              <Dato rotulo="Combustible" valor={vehiculo.tipo_combustible ?? '—'} style={estilos.dato} />
            </View>
          </View>
        </Tarjeta>

        {!enLinea ? (
          <Aviso tono="warning" icono="cloud-offline-outline">
            Sin conexión. Puede realizar el checklist y abrir los documentos ya descargados.
          </Aviso>
        ) : null}

        <View style={{ gap: Espacio.md }}>
          <TituloSeccion titulo="Documentos" />

          {resumen.total === 0 ? (
            <Tarjeta>
              <Texto variante="secundario">Este vehículo no tiene documentos cargados.</Texto>
            </Tarjeta>
          ) : (
            <>
              {resumen.vencidos + resumen.faltantes > 0 ? (
                <Aviso tono="danger" icono="alert-circle" titulo="Documentación incompleta">
                  Hay documentos vencidos o faltantes. Avise al encargado de flota antes de usar el vehículo.
                </Aviso>
              ) : resumen.porVencer > 0 ? (
                <Aviso tono="warning" icono="time-outline" titulo="Documentos por vencer">
                  Avise al encargado de flota para que los renueve a tiempo.
                </Aviso>
              ) : null}

              <Tarjeta relleno={0}>
                {vehiculo.documentos.map((doc, indice) => (
                  <View key={`${doc.tipo_documento_id}-${doc.id ?? 'faltante'}`}>
                    {indice > 0 ? <Separador /> : null}
                    <FilaDocumento
                      doc={doc}
                      descargado={estaDescargado(doc)}
                      bajando={bajando === doc.id && doc.id !== null}
                      onPress={() => abrir(doc)}
                    />
                  </View>
                ))}
              </Tarjeta>

              {sinDescargar.length > 0 ? (
                <Boton
                  titulo={`Guardar ${sinDescargar.length === 1 ? '1 documento' : `${sinDescargar.length} documentos`} en el teléfono`}
                  icono="download-outline"
                  variante="secundario"
                  onPress={descargarTodos}
                  cargando={bajando === 'todos'}
                  deshabilitado={!enLinea || bajando !== null}
                  ancho
                  accessibilityHint="Descarga los documentos para abrirlos sin conexión"
                />
              ) : conArchivo.length > 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="checkmark-circle" size={16} color={tema.success} />
                  <Texto variante="secundario">Todos los documentos están disponibles sin conexión</Texto>
                </View>
              ) : null}
            </>
          )}
        </View>

        {vehiculo.incidentes_pendientes.length > 0 ? (
          <View style={{ gap: Espacio.md }}>
            <TituloSeccion titulo={`Incidentes abiertos (${vehiculo.incidentes_pendientes.length})`} />
            {vehiculo.incidentes_pendientes.map((incidente) => (
              <TarjetaIncidente key={incidente.id} incidente={incidente} />
            ))}
          </View>
        ) : null}
      </ScrollConIndicador>

      <View
        style={[
          estilos.pie,
          { backgroundColor: tema.surface, borderTopColor: tema.border, paddingBottom: insets.bottom + Espacio.md },
          sombra(tema, 2),
        ]}>
        {plantillas.length === 0 ? (
          <Texto variante="secundario" style={{ textAlign: 'center' }}>
            No hay plantillas de checklist activas para este tipo de vehículo.
          </Texto>
        ) : escaneado ? (
          <Boton
            titulo="Realizar checklist"
            icono="clipboard-outline"
            tamano="grande"
            ancho
            onPress={() => router.push(`/checklist/nuevo/${vehiculo.id}`)}
          />
        ) : (
          // Sin haber leído el adhesivo solo se consulta la ficha: el checklist exige estar frente al vehículo.
          <View style={{ gap: Espacio.sm }}>
            <Texto variante="secundario" style={{ textAlign: 'center' }}>
              Para realizar el checklist, escanee el código QR pegado en este vehículo.
            </Texto>
            <Boton titulo="Escanear código QR" icono="qr-code-outline" variante="secundario" ancho onPress={() => router.push('/escanear')} />
          </View>
        )}
      </View>
    </View>
  );
}

function FilaDocumento({
  doc,
  descargado,
  bajando,
  onPress,
}: {
  doc: DocumentoVehiculo;
  descargado: boolean;
  bajando: boolean;
  onPress: () => void;
}) {
  const tema = useTheme();
  const estado = ETIQUETA_DOCUMENTO[estadoDocumento(doc)];
  const abrible = doc.id !== null && doc.tiene_archivo;

  const detalle =
    doc.id === null
      ? 'Requerido para este vehículo'
      : doc.fecha_termino
        ? `Vence el ${fechaCorta(doc.fecha_termino)}`
        : 'Sin fecha de vencimiento';

  return (
    <Pressable
      accessibilityRole={abrible ? 'button' : 'text'}
      accessibilityLabel={`${doc.nombre}, ${estado.texto}, ${detalle}${abrible ? (descargado ? ', disponible sin conexión' : ', toque para descargar') : ''}`}
      disabled={!abrible || bajando}
      onPress={onPress}
      style={({ pressed }) => [estilos.documento, pressed && { backgroundColor: tema.surfaceAlt }]}>
      <View style={{ flex: 1, gap: 4 }}>
        <Texto variante="cuerpoMedio">{doc.nombre}</Texto>
        <Texto variante="secundario">{detalle}</Texto>
        <Etiqueta texto={estado.texto} tono={estado.tono} />
      </View>
      {bajando ? (
        <ActivityIndicator color={tema.tint} />
      ) : abrible ? (
        <View style={{ alignItems: 'center', gap: 2, minWidth: 56 }}>
          <Ionicons name={descargado ? 'document-text' : 'cloud-download-outline'} size={24} color={tema.tint} />
          <Texto variante="secundario" color="acento" style={{ fontSize: 11 }}>
            {descargado ? 'Abrir' : 'Descargar'}
          </Texto>
        </View>
      ) : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  iconoVehiculo: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: Espacio.lg,
  },
  dato: {
    width: '50%',
    paddingRight: Espacio.sm,
  },
  documento: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espacio.md,
    padding: Espacio.lg,
  },
  pie: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: Espacio.md,
    paddingHorizontal: Espacio.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
