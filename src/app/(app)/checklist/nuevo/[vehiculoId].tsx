import Ionicons from "@expo/vector-icons/Ionicons";
import * as Crypto from "expo-crypto";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Alert,
    FlatList,
    Platform,
    Pressable,
    StyleSheet,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { renderScrollConIndicador } from "@/components/ui/desplazamiento";
import { ModalFirma } from "@/components/checklist/modal-firma";
import { ModalIncidente } from "@/components/checklist/modal-incidente";
import {
    LeyendaRespuestas,
    TarjetaItem,
} from "@/components/checklist/tarjeta-item";
import { TarjetaIncidente } from "@/components/incidentes";
import {
    Aviso,
    Cargando,
    EstadoVacio,
    Etiqueta,
    Patente,
    Tarjeta,
    TituloSeccion,
} from "@/components/ui/basicos";
import { Boton, BotonIcono } from "@/components/ui/boton";
import { Campo } from "@/components/ui/campo";
import { Texto } from "@/components/ui/texto";
import {
    coloresDeTono,
    Espacio,
    Fuentes,
    Radio,
    sombra,
} from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { borrarArchivo, borrarCarpeta, guardarFirma } from "@/lib/archivos";
import {
    cerrarBorrador,
    descartarBorrador,
    guardarBorrador,
    leerBorrador,
    type Borrador,
} from "@/lib/borrador";
import { plantillasPara, useCatalogo, useVehiculo } from "@/lib/catalogo";
import {
    armarCarga,
    calcularResumen,
    errorKilometraje,
    estaRespondido,
    RESPUESTA_VACIA,
    respuestaDe,
    tieneAvance,
} from "@/lib/checklist";
import { encolar, sincronizar } from "@/lib/cola";
import {
    olvidarEscaneo,
    useEscaneoVigente,
    useVehiculoEscaneado,
} from "@/lib/escaneo";
import { fechaCorta, km } from "@/lib/formato";
import { capturarFoto } from "@/lib/fotos";
import { useSesion } from "@/lib/sesion";
import {
    descripcionVehiculo,
    ETIQUETA_SEVERIDAD,
    TONO_SEVERIDAD,
} from "@/lib/vehiculos";
import type {
    DocumentoVehiculo,
    IncidenteNuevo,
    ItemPlantilla,
    Respuesta,
} from "@/types";

/**
 * Cada incidente lleva una foto y el servidor acepta un número limitado de archivos por
 * envío (max_file_uploads de PHP, 20 por defecto, contando la firma y las fotos de ítems).
 */
const MAXIMO_INCIDENTES = 8;

export default function NuevoChecklist() {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const { usuario } = useSesion();
  const vehiculoId = Number(
    useLocalSearchParams<{ vehiculoId: string }>().vehiculoId,
  );
  const { catalogo, iniciando } = useCatalogo();
  const escaneado = useEscaneoVigente(vehiculoId);
  const delCatalogo = useVehiculo(vehiculoId);
  // Un vehículo de otro proyecto no está en el catálogo: solo existe mientras dure el escaneo.
  const escaneadoFuera = useVehiculoEscaneado(vehiculoId);
  const vehiculo = delCatalogo ?? escaneadoFuera;
  const fueraDeAlcance = delCatalogo === null && escaneadoFuera !== null;

  const [borrador, setBorrador] = useState<Borrador | null>(null);
  /** Tras el primer intento de enviar se señalan los ítems sin responder. */
  const [revisando, setRevisando] = useState(false);
  const [verAbiertos, setVerAbiertos] = useState(false);
  /** Incidente en edición: su posición, 'nuevo', o null con el formulario cerrado. */
  const [editando, setEditando] = useState<number | "nuevo" | null>(null);
  const [firmando, setFirmando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fotoEnCurso, setFotoEnCurso] = useState<number | null>(null);

  const lista = useRef<FlatList<ItemPlantilla>>(null);
  // Una vez enviado a la cola, el guardado automático no debe revivir el borrador.
  const terminado = useRef(false);
  // El borrador se resuelve una sola vez por pantalla: una actualización del catálogo no debe volver a preguntar.
  const iniciado = useRef(false);

  const usuarioId = usuario?.id ?? null;
  const hayVehiculo = vehiculo !== null;
  const plantillas = useMemo(
    () => plantillasPara(catalogo, vehiculo),
    [catalogo, vehiculo],
  );
  const unicaPlantilla = plantillas.length === 1 ? plantillas[0].id : null;

  /* ---------- inicio: retomar un borrador o empezar uno nuevo ---------- */

  useEffect(() => {
    if (!usuarioId || !hayVehiculo || iniciado.current) return;

    let vigente = true;

    const nuevo = (): Borrador => ({
      uuid: Crypto.randomUUID(),
      plantillaId: unicaPlantilla,
      kilometraje: "",
      respuestas: {},
      incidentes: [],
      iniciadoEn: new Date().toISOString(),
    });

    leerBorrador(usuarioId, vehiculoId).then((previo) => {
      if (!vigente || iniciado.current) return;

      iniciado.current = true;

      if (!previo || !tieneAvance(previo)) {
        setBorrador(
          previo
            ? { ...previo, plantillaId: previo.plantillaId ?? unicaPlantilla }
            : nuevo(),
        );
        return;
      }

      Alert.alert(
        "Checklist sin terminar",
        `Tiene un checklist a medias para este vehículo, iniciado el ${fechaCorta(previo.iniciadoEn)}.`,
        [
          {
            text: "Empezar de nuevo",
            style: "destructive",
            onPress: () => {
              borrarCarpeta(previo.uuid);
              setBorrador(nuevo());
            },
          },
          { text: "Continuar", onPress: () => setBorrador(previo) },
        ],
        { cancelable: false },
      );
    });

    return () => {
      vigente = false;
    };
  }, [usuarioId, vehiculoId, hayVehiculo, unicaPlantilla]);

  /* ---------- guardado automático del borrador ---------- */

  useEffect(() => {
    if (!borrador || !usuarioId) return;

    const espera = setTimeout(() => {
      if (!terminado.current)
        guardarBorrador(usuarioId, vehiculoId, borrador).catch(() => {});
    }, 800);

    return () => clearTimeout(espera);
  }, [borrador, usuarioId, vehiculoId]);

  /* ---------- cambios (estables: evitan redibujar toda la lista de ítems) ---------- */

  const responder = useCallback((itemId: number, respuesta: Respuesta) => {
    setBorrador((previo) =>
      previo
        ? {
            ...previo,
            respuestas: {
              ...previo.respuestas,
              [itemId]: {
                ...(previo.respuestas[itemId] ?? RESPUESTA_VACIA),
                respuesta,
              },
            },
          }
        : previo,
    );
  }, []);

  const observar = useCallback((itemId: number, observaciones: string) => {
    setBorrador((previo) =>
      previo
        ? {
            ...previo,
            respuestas: {
              ...previo.respuestas,
              [itemId]: {
                ...(previo.respuestas[itemId] ?? RESPUESTA_VACIA),
                observaciones,
              },
            },
          }
        : previo,
    );
  }, []);

  const tomarFoto = useCallback(
    async (item: ItemPlantilla) => {
      // Una foto a la vez: en equipos lentos la cámara y el redimensionado consumen bastante memoria.
      if (fotoEnCurso !== null) return;

      const uuid = borrador?.uuid;

      if (!uuid) return;

      setFotoEnCurso(item.id);

      try {
        const uri = await capturarFoto(uuid, `item-${item.id}`);

        if (uri) {
          setBorrador((previo) => {
            if (!previo) return previo;

            borrarArchivo(previo.respuestas[item.id]?.foto);

            return {
              ...previo,
              respuestas: {
                ...previo.respuestas,
                [item.id]: {
                  ...(previo.respuestas[item.id] ?? RESPUESTA_VACIA),
                  foto: uri,
                  respuesta: "cumple",
                },
              },
            };
          });
        }
      } catch {
        Alert.alert("No se pudo guardar la foto", "Intente nuevamente.");
      } finally {
        setFotoEnCurso(null);
      }
    },
    [borrador?.uuid, fotoEnCurso],
  );

  /* ---------- a partir de aquí ya no hay hooks: se puede cortar la vista ---------- */

  if (!vehiculo || !catalogo) {
    return iniciando ? (
      <Cargando />
    ) : (
      <EstadoVacio
        icono="car-outline"
        titulo="Vehículo no disponible"
        mensaje="No está en los datos descargados. Conéctese a internet y vuelva a intentarlo."
      />
    );
  }

  // El checklist se hace frente al vehículo: sin el QR leído no se puede llenar.
  if (!escaneado) {
    return (
      <EstadoVacio
        icono="qr-code-outline"
        titulo="Escanee el código QR"
        mensaje="Para realizar el checklist debe leer el código QR pegado en el vehículo."
        accion={{
          titulo: "Escanear código QR",
          icono: "qr-code-outline",
          onPress: () => router.replace("/escanear"),
        }}
      />
    );
  }

  if (plantillas.length === 0) {
    return (
      <EstadoVacio
        icono="clipboard-outline"
        titulo="Sin plantillas"
        mensaje="No hay plantillas de checklist activas para este tipo de vehículo."
      />
    );
  }

  if (!borrador || !usuario) return <Cargando />;

  const plantilla =
    plantillas.find((p) => p.id === borrador.plantillaId) ?? null;
  const items = plantilla?.items ?? [];
  const respondidos = items.filter((item) =>
    estaRespondido(item, respuestaDe(borrador, item)),
  ).length;
  const resumen = calcularResumen(plantilla, borrador, vehiculo);
  const problemaKm = errorKilometraje(borrador.kilometraje);
  const kmIngresado = Number(borrador.kilometraje);
  const kmMenor =
    !problemaKm &&
    vehiculo.kilometraje !== null &&
    kmIngresado < vehiculo.kilometraje;
  const avance = items.length > 0 ? respondidos / items.length : 0;

  // Documentos del vehículo por tipo: evita recorrer la lista dentro de cada ítem documental.
  const documentosPorTipo = new Map<number, DocumentoVehiculo>();

  for (const doc of vehiculo.documentos) {
    if (doc.id !== null) documentosPorTipo.set(doc.tipo_documento_id, doc);
  }

  function elegirPlantilla(id: number) {
    if (!borrador || id === borrador.plantillaId) return;

    const aplicar = () => {
      // Las fotos pertenecen a ítems de la plantilla anterior.
      Object.values(borrador.respuestas).forEach((r) => borrarArchivo(r.foto));
      setBorrador({ ...borrador, plantillaId: id, respuestas: {} });
      setRevisando(false);
    };

    if (Object.keys(borrador.respuestas).length === 0) {
      aplicar();
      return;
    }

    Alert.alert(
      "Cambiar plantilla",
      "Se perderán las respuestas marcadas hasta ahora.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Cambiar", style: "destructive", onPress: aplicar },
      ],
    );
  }

  function guardarIncidente(incidente: IncidenteNuevo) {
    if (!borrador) return;

    const incidentes = borrador.incidentes.slice();

    if (typeof editando === "number") {
      if (incidentes[editando]?.foto !== incidente.foto)
        borrarArchivo(incidentes[editando]?.foto);
      incidentes[editando] = incidente;
    } else {
      incidentes.push(incidente);
    }

    setBorrador({ ...borrador, incidentes });
    setEditando(null);
  }

  function quitarIncidente(indice: number) {
    Alert.alert("Quitar incidente", "Se eliminará de este checklist.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Quitar",
        style: "destructive",
        onPress: () => {
          if (!borrador) return;

          borrarArchivo(borrador.incidentes[indice]?.foto);
          setBorrador({
            ...borrador,
            incidentes: borrador.incidentes.filter((_, i) => i !== indice),
          });
        },
      },
    ]);
  }

  function descartar() {
    Alert.alert(
      "Descartar checklist",
      "Se borrarán las respuestas y fotos de este checklist.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Descartar",
          style: "destructive",
          onPress: async () => {
            terminado.current = true;
            await descartarBorrador(usuario!.id, vehiculoId, borrador!.uuid);
            router.back();
          },
        },
      ],
    );
  }

  /* ---------- envío ---------- */

  function revisarYFirmar() {
    setRevisando(true);

    if (!plantilla) {
      Alert.alert(
        "Falta la plantilla",
        "Seleccione la plantilla de checklist que va a realizar.",
      );
      lista.current?.scrollToOffset({ offset: 0, animated: true });
      return;
    }

    if (problemaKm) {
      Alert.alert("Falta el kilometraje", problemaKm);
      lista.current?.scrollToOffset({ offset: 0, animated: true });
      return;
    }

    const primeroSinResponder = items.findIndex(
      (item) => !estaRespondido(item, respuestaDe(borrador!, item)),
    );

    if (primeroSinResponder >= 0) {
      const faltan = items.length - respondidos;

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {},
      );
      Alert.alert(
        "Checklist incompleto",
        faltan === 1
          ? "Falta 1 ítem por responder."
          : `Faltan ${faltan} ítems por responder.`,
      );
      lista.current?.scrollToIndex({
        index: primeroSinResponder,
        viewPosition: 0.15,
        animated: true,
      });
      return;
    }

    setFirmando(true);
  }

  async function finalizar(firmaTemporal: string) {
    if (!plantilla || !borrador || !usuario || !vehiculo) return;

    setGuardando(true);

    try {
      const carga = armarCarga(
        plantilla,
        borrador,
        vehiculo,
        guardarFirma(firmaTemporal, borrador.uuid),
      );

      terminado.current = true;

      await encolar({
        carga,
        resumen,
        patente: vehiculo.patente,
        vehiculoDesc: descripcionVehiculo(vehiculo),
        plantilla: plantilla.nombre,
      });
      await cerrarBorrador(usuario.id, vehiculoId);
      // El siguiente checklist exige volver a escanear el adhesivo.
      olvidarEscaneo();

      // No se espera el envío: la pantalla de resultado muestra cómo avanza.
      sincronizar();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      router.replace(`/checklist/resultado/${borrador.uuid}`);
    } catch (error) {
      console.warn("No se pudo guardar el checklist en el teléfono", error);
      terminado.current = false;
      setGuardando(false);
      Alert.alert(
        "No se pudo guardar",
        "Ocurrió un problema al guardar el checklist en el teléfono. Intente nuevamente.",
      );
    }
  }

  /* ---------- vista ---------- */

  const cabecera = (
    <View style={{ gap: Espacio.xl, marginBottom: Espacio.md }}>
      <Tarjeta>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: Espacio.md,
          }}
        >
          <View
            style={[
              estilos.iconoVehiculo,
              { backgroundColor: tema.primarySoft },
            ]}
          >
            <Ionicons name="car-sport" size={24} color={tema.tint} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Patente valor={vehiculo.patente} />
            <Texto variante="secundario" numberOfLines={1}>
              {[descripcionVehiculo(vehiculo), vehiculo.tipo_vehiculo]
                .filter(Boolean)
                .join(" · ")}
            </Texto>
          </View>
        </View>
      </Tarjeta>

      {fueraDeAlcance ? (
        <Aviso
          tono="info"
          icono="information-circle-outline"
          titulo="Vehículo de otro proyecto"
        >
          Puede hacerle el checklist porque escaneó su QR, pero no queda en su
          lista de vehículos ni puede consultar su documentación.
        </Aviso>
      ) : null}

      <View style={{ gap: Espacio.sm }}>
        <TituloSeccion titulo="Plantilla" />
        {plantillas.length === 1 ? (
          <Tarjeta>
            <Texto variante="cuerpoMedio">{plantillas[0].nombre}</Texto>
            <Texto variante="secundario">
              {plantillas[0].items.length} ítems
            </Texto>
          </Tarjeta>
        ) : (
          plantillas.map((p) => {
            const activa = p.id === borrador.plantillaId;

            return (
              <Pressable
                key={p.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: activa }}
                onPress={() => elegirPlantilla(p.id)}
                style={[
                  estilos.plantilla,
                  {
                    backgroundColor: activa ? tema.primarySoft : tema.surface,
                    borderColor: activa
                      ? tema.tint
                      : revisando && !plantilla
                        ? tema.danger
                        : tema.border,
                  },
                ]}
              >
                <Ionicons
                  name={activa ? "radio-button-on" : "radio-button-off"}
                  size={22}
                  color={activa ? tema.tint : tema.textMuted}
                />
                <View style={{ flex: 1 }}>
                  <Texto variante="cuerpoMedio">{p.nombre}</Texto>
                  <Texto variante="secundario">{p.items.length} ítems</Texto>
                </View>
              </Pressable>
            );
          })
        )}
      </View>

      <View style={{ gap: Espacio.sm }}>
        <TituloSeccion titulo="Odómetro" />
        <Tarjeta>
          <Campo
            rotulo="Kilometraje actual"
            value={borrador.kilometraje}
            onChangeText={(texto) =>
              setBorrador((previo) =>
                previo
                  ? {
                      ...previo,
                      kilometraje: texto.replace(/\D/g, "").slice(0, 7),
                    }
                  : previo,
              )
            }
            placeholder="Ej: 125000"
            keyboardType="number-pad"
            inputMode="numeric"
            returnKeyType="done"
            error={revisando ? problemaKm : null}
            ayuda={`Último registrado: ${km(vehiculo.kilometraje)}`}
            style={{ fontFamily: Fuentes.semibold, fontSize: 20 }}
            final={<Texto color="tenue">km</Texto>}
          />
          {kmMenor ? (
            <View style={{ marginTop: Espacio.md }}>
              <Aviso tono="warning" icono="alert-circle-outline">
                Es menor que el último kilometraje registrado. Revise que esté
                bien escrito.
              </Aviso>
            </View>
          ) : null}
        </Tarjeta>
      </View>

      {vehiculo.incidentes_pendientes.length > 0 ? (
        <View style={{ gap: Espacio.sm }}>
          <Aviso
            tono="warning"
            icono="warning-outline"
            titulo={
              vehiculo.incidentes_pendientes.length === 1
                ? "Este vehículo tiene 1 incidente abierto"
                : `Este vehículo tiene ${vehiculo.incidentes_pendientes.length} incidentes abiertos`
            }
            accion={{
              titulo: verAbiertos ? "Ocultar" : "Ver incidentes",
              onPress: () => setVerAbiertos((v) => !v),
            }}
          >
            Ya están reportados: no es necesario informarlos de nuevo.
          </Aviso>
          {verAbiertos
            ? vehiculo.incidentes_pendientes.map((i) => (
                <TarjetaIncidente key={i.id} incidente={i} />
              ))
            : null}
        </View>
      ) : null}

      {plantilla ? (
        <View style={{ gap: Espacio.md }}>
          <TituloSeccion titulo={`Ítems (${respondidos}/${items.length})`} />
          <LeyendaRespuestas />
        </View>
      ) : (
        <Aviso tono="info" icono="information-circle-outline">
          Seleccione una plantilla para ver los ítems a revisar.
        </Aviso>
      )}
    </View>
  );

  const pie = plantilla ? (
    <View style={{ gap: Espacio.md, marginTop: Espacio.xl }}>
      <TituloSeccion titulo="Incidentes" />
      <Texto variante="secundario">
        Si detecta un daño o una falla nueva en el vehículo, repórtelo aquí con
        una foto.
      </Texto>

      {borrador.incidentes.map((incidente, indice) => {
        const tono = TONO_SEVERIDAD[incidente.severidad];

        return (
          <View
            key={indice}
            style={[
              estilos.incidente,
              {
                backgroundColor: tema.surface,
                borderColor: tema.border,
                borderLeftColor: coloresDeTono(tema, tono).texto,
              },
            ]}
          >
            {incidente.foto ? (
              <Image
                source={{ uri: incidente.foto }}
                style={[
                  estilos.fotoIncidente,
                  { backgroundColor: tema.neutralSoft },
                ]}
                contentFit="cover"
                // En equipos lentos conviene no mantener la imagen completa en memoria.
                recyclingKey={incidente.foto}
                cachePolicy="disk"
              />
            ) : null}
            <View style={{ flex: 1, gap: 4 }}>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Texto variante="cuerpoMedio">
                  {catalogo.catalogos.tipos_incidente[incidente.tipo] ??
                    incidente.tipo}
                </Texto>
                <Etiqueta
                  texto={ETIQUETA_SEVERIDAD[incidente.severidad]}
                  tono={tono}
                />
              </View>
              <Texto variante="secundario" numberOfLines={2}>
                {incidente.descripcion}
              </Texto>
              {incidente.ubicacion ? (
                <Texto variante="secundario" color="tenue">
                  {incidente.ubicacion}
                </Texto>
              ) : null}
            </View>
            <View>
              <BotonIcono
                icono="create-outline"
                etiqueta="Editar incidente"
                color={tema.tint}
                tamano={40}
                onPress={() => setEditando(indice)}
              />
              <BotonIcono
                icono="trash-outline"
                etiqueta="Quitar incidente"
                color={tema.danger}
                tamano={40}
                onPress={() => quitarIncidente(indice)}
              />
            </View>
          </View>
        );
      })}

      {borrador.incidentes.length < MAXIMO_INCIDENTES ? (
        <Boton
          titulo="Reportar incidente"
          icono="add-circle-outline"
          variante="secundario"
          onPress={() => setEditando("nuevo")}
          ancho
        />
      ) : (
        <Texto variante="secundario" color="tenue">
          Se alcanzó el máximo de {MAXIMO_INCIDENTES} incidentes por checklist.
        </Texto>
      )}
    </View>
  ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <BotonIcono
              icono="trash-outline"
              etiqueta="Descartar checklist"
              color={tema.danger}
              onPress={descartar}
            />
          ),
        }}
      />

      <FlatList
        renderScrollComponent={renderScrollConIndicador}
        ref={lista}
        data={items}
        keyExtractor={claveItem}
        contentContainerStyle={{
          padding: Espacio.lg,
          paddingBottom: Espacio.xxxl,
          gap: Espacio.sm,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        // Ajustes para equipos de gama baja: se dibuja poco a la vez y se liberan las
        // tarjetas que quedan fuera de la pantalla.
        initialNumToRender={6}
        maxToRenderPerBatch={5}
        updateCellsBatchingPeriod={60}
        windowSize={7}
        removeClippedSubviews={Platform.OS === "android"}
        ListHeaderComponent={cabecera}
        ListFooterComponent={pie ?? undefined}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          // El ítem aún no se dibuja: se avanza por estimación y luego se afina.
          lista.current?.scrollToOffset({
            offset: averageItemLength * index,
            animated: true,
          });
          setTimeout(
            () =>
              lista.current?.scrollToIndex({
                index,
                viewPosition: 0.15,
                animated: true,
              }),
            300,
          );
        }}
        renderItem={({ item, index }) => {
          const respuesta = respuestaDe(borrador, item);

          return (
            <TarjetaItem
              numero={index + 1}
              item={item}
              respuesta={respuesta}
              documento={
                item.tipo_documento_id
                  ? (documentosPorTipo.get(item.tipo_documento_id) ?? null)
                  : null
              }
              falta={revisando && !estaRespondido(item, respuesta)}
              procesandoFoto={fotoEnCurso === item.id}
              onResponder={responder}
              onObservacion={observar}
              onFoto={tomarFoto}
            />
          );
        }}
      />

      <View
        style={[
          estilos.barra,
          {
            backgroundColor: tema.surface,
            borderTopColor: tema.border,
            paddingBottom: insets.bottom + Espacio.md,
          },
          sombra(tema, 2),
        ]}
      >
        <View style={{ flex: 1, gap: 6 }}>
          <Texto variante="secundarioMedio">
            {plantilla
              ? `${respondidos} de ${items.length} ítems`
              : "Sin plantilla"}
          </Texto>
          <View style={[estilos.progreso, { backgroundColor: tema.border }]}>
            <View
              style={{
                width: `${Math.round(avance * 100)}%`,
                height: "100%",
                borderRadius: Radio.pill,
                backgroundColor: avance === 1 ? tema.success : tema.primary,
              }}
            />
          </View>
        </View>
        <Boton
          titulo="Firmar y enviar"
          icono="create-outline"
          onPress={revisarYFirmar}
        />
      </View>

      {/* Los modales solo se montan cuando se usan: en equipos lentos abrir la pantalla es más rápido. */}
      {editando !== null ? (
        <ModalIncidente
          visible
          inicial={
            typeof editando === "number"
              ? (borrador.incidentes[editando] ?? null)
              : null
          }
          catalogos={catalogo.catalogos}
          uuid={borrador.uuid}
          onGuardar={guardarIncidente}
          onCerrar={() => setEditando(null)}
        />
      ) : null}

      {firmando ? (
        <ModalFirma
          visible
          nombre={usuario.nombre}
          resumen={resumen}
          guardando={guardando}
          onConfirmar={finalizar}
          onCerrar={() => {
            if (!guardando) setFirmando(false);
          }}
        />
      ) : null}
    </View>
  );
}

const claveItem = (item: ItemPlantilla) => String(item.id);

const estilos = StyleSheet.create({
  iconoVehiculo: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  plantilla: {
    flexDirection: "row",
    alignItems: "center",
    gap: Espacio.md,
    padding: Espacio.lg,
    borderRadius: Radio.md,
    borderWidth: 1.5,
  },
  incidente: {
    flexDirection: "row",
    alignItems: "center",
    gap: Espacio.md,
    padding: Espacio.md,
    borderRadius: Radio.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 4,
  },
  fotoIncidente: {
    width: 56,
    height: 56,
    borderRadius: Radio.sm,
  },
  barra: {
    flexDirection: "row",
    alignItems: "center",
    gap: Espacio.lg,
    paddingTop: Espacio.md,
    paddingHorizontal: Espacio.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  progreso: {
    height: 6,
    borderRadius: Radio.pill,
    overflow: "hidden",
  },
});
