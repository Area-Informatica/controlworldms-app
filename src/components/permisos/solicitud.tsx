import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import * as Crypto from "expo-crypto";
import { router, type Href } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FirmaPermiso } from "@/components/permisos/firma";
import { Aviso, Cargando, Chip, Separador, Tarjeta } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Campo } from "@/components/ui/campo";
import { ScrollConIndicador } from "@/components/ui/desplazamiento";
import { Texto } from "@/components/ui/texto";
import { Espacio, Radio, TactilMinimo } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { cargarCatalogoPermisos, encolarPermiso, sincronizarPermisos } from "@/lib/permisos";
import { guardarFirma, borrarCarpeta } from "@/lib/archivos";
import { diasHabilesIncluidos, fechaHoraPermisos, formatearRut, minutosSolicitados, validarSolicitudPermiso } from "@/lib/reglas-permisos";
import { useEnLinea } from "@/lib/red";
import { useSesion } from "@/lib/sesion";
import type { CatalogoPermisos, SolicitudPermisoLocal } from "@/types";

type CampoFecha = "fecha_inicio" | "fecha_fin" | "hora_inicio" | "hora_fin";
type Selector = "cargo" | "ubicacion" | "jefe";
type Opcion = { id: number; nombre: string; detalle?: string };

function aFecha(valor: string, hora = false): Date {
  if (hora) {
    const [horas, minutos] = valor.split(":").map(Number);
    const fecha = new Date();
    fecha.setHours(Number.isFinite(horas) ? horas : 8, Number.isFinite(minutos) ? minutos : 0, 0, 0);
    return fecha;
  }
  return valor ? new Date(`${valor}T12:00:00`) : new Date();
}

function fechaISO(valor: Date): string {
  return `${valor.getFullYear()}-${String(valor.getMonth() + 1).padStart(2, "0")}-${String(valor.getDate()).padStart(2, "0")}`;
}

function horaISO(valor: Date): string {
  return `${String(valor.getHours()).padStart(2, "0")}:${String(valor.getMinutes()).padStart(2, "0")}`;
}

function fechaLegible(valor: string): string {
  if (!valor) return "Seleccionar fecha";
  const [anio, mes, dia] = valor.split("-");
  return `${dia}/${mes}/${anio}`;
}

export function SolicitudPermiso() {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const enLinea = useEnLinea();
  const { usuario } = useSesion();
  const [catalogo, setCatalogo] = useState<CatalogoPermisos | null>(null);
  const [catalogoCache, setCatalogoCache] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null);
  const [unidad, setUnidad] = useState<"horas" | "dias">("horas");
  const [rut, setRut] = useState("");
  const [cargoId, setCargoId] = useState<number | null>(null);
  const [ubicacionId, setUbicacionId] = useState<number | null>(null);
  const [jefeId, setJefeId] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [horaInicio, setHoraInicio] = useState("");
  const [horaFin, setHoraFin] = useState("");
  const [selector, setSelector] = useState<Selector | null>(null);
  const [buscarOpcion, setBuscarOpcion] = useState("");
  const [picker, setPicker] = useState<{ campo: CampoFecha; valor: Date; minima?: Date } | null>(null);
  const [firmaVisible, setFirmaVisible] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);

  const usuarioId = usuario?.id;
  useEffect(() => {
    let vigente = true;
    if (!usuarioId) return;

    cargarCatalogoPermisos(usuarioId)
      .then((resultado) => {
        if (!vigente) return;
        setCatalogo(resultado.catalogo);
        setCatalogoCache(resultado.desdeCache);
        setErrorCatalogo(resultado.error);
      })
      .catch((error: unknown) => {
        if (vigente) setErrorCatalogo(error instanceof Error ? error.message : "No se pudo cargar el catálogo.");
      })
      .finally(() => { if (vigente) setCargando(false); });

    return () => { vigente = false; };
  }, [usuarioId]);

  const minutos = useMemo(
    () => horaInicio && horaFin ? minutosSolicitados(horaInicio, horaFin) : null,
    [horaInicio, horaFin],
  );
  const dias = useMemo(
    () => fechaInicio && fechaFin ? diasHabilesIncluidos(fechaInicio, fechaFin) : null,
    [fechaInicio, fechaFin],
  );
  const sueldo = unidad === "dias" ? false : minutos !== null && minutos > 0 && Boolean(catalogo && minutos <= catalogo.reglas.minutos_con_goce);

  const opciones: Opcion[] = selector === "cargo"
    ? (catalogo?.cargos ?? [])
    : selector === "ubicacion"
      ? (catalogo?.ubicaciones ?? [])
      : (catalogo?.jefes ?? []).map((jefe) => ({ id: jefe.id, nombre: jefe.nombre, detalle: jefe.email }));
  const opcionesVisibles = opciones.filter((opcion) =>
    `${opcion.nombre} ${opcion.detalle ?? ""}`.toLocaleLowerCase("es").includes(buscarOpcion.trim().toLocaleLowerCase("es")),
  );

  function actualizarFecha(campo: CampoFecha, valor: Date) {
    if (campo === "fecha_inicio") {
      const nueva = fechaISO(valor);
      setFechaInicio(nueva);
      if (unidad === "dias" && (!fechaFin || fechaFin < nueva)) setFechaFin(nueva);
    } else if (campo === "fecha_fin") {
      setFechaFin(fechaISO(valor));
    } else if (campo === "hora_inicio") {
      setHoraInicio(horaISO(valor));
    } else {
      setHoraFin(horaISO(valor));
    }
    setErrorFormulario(null);
  }

  function abrirPicker(campo: CampoFecha) {
    if (!catalogo) return;
    const esHora = campo === "hora_inicio" || campo === "hora_fin";
    const actual = aFecha(esHora ? (campo === "hora_inicio" ? horaInicio : horaFin) : (campo === "fecha_inicio" ? fechaInicio : fechaFin), esHora);
    const limites = fechaHoraPermisos(catalogo.zona_horaria);
    const minima = campo === "fecha_inicio"
      ? fechaComoDate(unidad === "dias" ? limites.manana : limites.hoy)
      : campo === "fecha_fin"
        ? fechaComoDate(fechaInicio > limites.manana ? fechaInicio : limites.manana)
        : undefined;
    setPicker({ campo, valor: minima && actual < minima ? minima : actual, minima });
  }

  function fechaComoDate(valor?: string): Date | undefined {
    return valor ? new Date(`${valor}T12:00:00`) : undefined;
  }

  function armarSolicitud(firmaUri: string): SolicitudPermisoLocal {
    return {
      rut: rut.trim(),
      cargo_id: cargoId ?? 0,
      ubicacion_id: ubicacionId ?? 0,
      motivo: motivo.trim(),
      jefe_directo_id: jefeId ?? 0,
      unidad,
      fecha_inicio: fechaInicio,
      fecha_fin: unidad === "dias" ? fechaFin : fechaInicio,
      hora_inicio: unidad === "horas" ? horaInicio : "",
      hora_fin: unidad === "horas" ? horaFin : "",
      firma_uri: firmaUri,
    };
  }

  function solicitarFirma() {
    if (!catalogo) return;
    const validacion = validarSolicitudPermiso(armarSolicitud(""), catalogo);
    if (validacion) {
      setErrorFormulario(validacion);
      return;
    }
    setErrorFormulario(null);
    if (!sueldo) {
      Alert.alert(
        "Permiso sin goce de sueldo",
        "El período seleccionado no tiene goce de sueldo. ¿Quieres solicitarlo igualmente?",
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Continuar", onPress: () => setFirmaVisible(true) },
        ],
      );
      return;
    }
    setFirmaVisible(true);
  }

  async function confirmarFirma(uriTemporal: string) {
    if (!catalogo || guardando) return;
    const validacion = validarSolicitudPermiso(armarSolicitud(""), catalogo);
    if (validacion) {
      setFirmaVisible(false);
      setErrorFormulario(validacion);
      return;
    }
    setGuardando(true);
    const uuid = Crypto.randomUUID();
    try {
      const firmaUri = guardarFirma(uriTemporal, uuid);
      await encolarPermiso(uuid, armarSolicitud(firmaUri), catalogo.usuario.id);
      setFirmaVisible(false);
      void sincronizarPermisos();
      router.replace("/permisos" as Href);
    } catch (error) {
      borrarCarpeta(uuid);
      setErrorFormulario(error instanceof Error ? error.message : "No se pudo guardar la solicitud en el teléfono.");
    } finally {
      setGuardando(false);
    }
  }

  function elegirOpcion(opcion: Opcion) {
    if (selector === "cargo") setCargoId(opcion.id);
    if (selector === "ubicacion") setUbicacionId(opcion.id);
    if (selector === "jefe") setJefeId(opcion.id);
    setSelector(null);
    setBuscarOpcion("");
  }

  if (cargando && !catalogo) return <Cargando mensaje="Cargando formulario de permisos…" />;

  return (
    <>
      <ScrollConIndicador
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: Espacio.lg, paddingBottom: Espacio.xxxl, gap: Espacio.md }}
      >
        <Texto variante="titulo" color="acento">Solicitud laboral</Texto>
        <Texto variante="secundario">Completa el formulario y fírmalo. Si no hay conexión, quedará en el teléfono para enviarse automáticamente después.</Texto>
        {!enLinea ? (
          <Aviso tono="warning" icono="cloud-offline-outline" titulo="Sin conexión">
            La solicitud se guardará en este dispositivo y se enviará cuando vuelva internet.
          </Aviso>
        ) : null}
        {catalogoCache ? (
          <Aviso tono="info" icono="time-outline" titulo="Catálogo guardado">
            Se usan los cargos, ubicaciones y jefaturas de la última conexión. El servidor validará la solicitud al recibirla.
          </Aviso>
        ) : null}
        {!catalogo ? (
          <Aviso tono="danger" titulo="No se pudo abrir el formulario" accion={{ titulo: "Reintentar", onPress: () => {
            if (!usuario) return;
            setCargando(true);
            cargarCatalogoPermisos(usuario.id).then((resultado) => {
              setCatalogo(resultado.catalogo);
              setCatalogoCache(resultado.desdeCache);
              setErrorCatalogo(resultado.error);
            }).finally(() => setCargando(false));
          } }}>
            {errorCatalogo ?? "Conéctate para descargar el catálogo antes de crear un permiso."}
          </Aviso>
        ) : (
          <>
            <Tarjeta>
              <View style={{ gap: Espacio.md }}>
                <Texto variante="subtitulo">Trabajador</Texto>
                <DatoFormulario rotulo="Nombre" valor={catalogo.usuario.nombre} />
                <Campo
                  rotulo="RUT"
                  placeholder="12.345.678-5"
                  value={rut}
                  onChangeText={(valor) => setRut(formatearRut(valor))}
                  autoCapitalize="characters"
                  maxLength={12}
                />
                <BotonSelector titulo="Cargo" valor={catalogo.cargos.find((item) => item.id === cargoId)?.nombre} onPress={() => { setSelector("cargo"); setBuscarOpcion(""); }} />
                <BotonSelector titulo="Ubicación" valor={catalogo.ubicaciones.find((item) => item.id === ubicacionId)?.nombre} onPress={() => { setSelector("ubicacion"); setBuscarOpcion(""); }} />
                <BotonSelector titulo="Jefe directo" valor={catalogo.jefes.find((item) => item.id === jefeId)?.nombre} onPress={() => { setSelector("jefe"); setBuscarOpcion(""); }} />
              </View>
            </Tarjeta>

            <Tarjeta>
              <View style={{ gap: Espacio.md }}>
                <Texto variante="subtitulo">Período y motivo</Texto>
                <Texto variante="secundarioMedio">Duración del permiso</Texto>
                <View style={{ flexDirection: "row", gap: Espacio.sm }}>
                  <Chip texto="Por horas" activo={unidad === "horas"} onPress={() => { setUnidad("horas"); setErrorFormulario(null); }} />
                  <Chip texto="Por días" activo={unidad === "dias"} onPress={() => { setUnidad("dias"); setErrorFormulario(null); }} />
                </View>
                <BotonSelector
                  titulo={unidad === "horas" ? "Fecha del permiso" : "Desde"}
                  valor={fechaLegible(fechaInicio)}
                  onPress={() => abrirPicker("fecha_inicio")}
                />
                {unidad === "dias" ? (
                  <BotonSelector titulo="Hasta" valor={fechaLegible(fechaFin)} onPress={() => abrirPicker("fecha_fin")} />
                ) : (
                  <>
                    <Texto variante="secundarioMedio">Horarios de oficina</Texto>
                    <View style={{ gap: Espacio.sm }}>
                      {catalogo.horarios_oficina.map((horario) => (
                        <Chip
                          key={horario.nombre}
                          texto={`${horario.nombre} · ${horario.inicio}–${horario.fin}`}
                          activo={horaInicio === horario.inicio && horaFin === horario.fin}
                          onPress={() => { setHoraInicio(horario.inicio); setHoraFin(horario.fin); setErrorFormulario(null); }}
                        />
                      ))}
                    </View>
                    <View style={{ flexDirection: "row", gap: Espacio.sm }}>
                      <View style={{ flex: 1 }}>
                        <BotonSelector titulo="Hora de inicio" valor={horaInicio || undefined} onPress={() => abrirPicker("hora_inicio")} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <BotonSelector titulo="Hora de término" valor={horaFin || undefined} onPress={() => abrirPicker("hora_fin")} />
                      </View>
                    </View>
                  </>
                )}
                {picker ? (
                  <View style={{ gap: Espacio.sm, padding: Espacio.sm, backgroundColor: tema.surfaceAlt, borderRadius: Radio.md }}>
                    <DateTimePicker
                      key={picker.campo}
                      value={picker.valor}
                      mode={picker.campo.startsWith("hora_") ? "time" : "date"}
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      presentation="dialog"
                      locale="es-CL"
                      is24Hour
                      minimumDate={picker.minima}
                      accentColor={tema.tint}
                      positiveButton={{ label: "Establecer" }}
                      negativeButton={{ label: "Cancelar" }}
                      onDismiss={() => setPicker(null)}
                      onValueChange={(_evento, valor) => {
                        if (Platform.OS === "android") {
                          actualizarFecha(picker.campo, valor);
                          setPicker(null);
                        } else {
                          setPicker({ ...picker, valor });
                        }
                      }}
                    />
                    {Platform.OS === "ios" ? (
                      <View style={{ flexDirection: "row", gap: Espacio.sm }}>
                        <Boton titulo="Cancelar" variante="secundario" tamano="compacto" onPress={() => setPicker(null)} />
                        <Boton titulo="Listo" tamano="compacto" onPress={() => {
                          actualizarFecha(picker.campo, picker.valor);
                          setPicker(null);
                        }} />
                      </View>
                    ) : null}
                  </View>
                ) : null}
                {unidad === "dias" && dias !== null ? (
                  <Aviso tono={dias > 0 ? "warning" : "danger"} icono="calendar-outline" titulo={`${dias} ${dias === 1 ? "día hábil" : "días hábiles"}`}>
                    {dias > 0 ? "Sin goce de sueldo." : "Selecciona al menos un día de lunes a viernes."}
                  </Aviso>
                ) : null}
                {unidad === "horas" && minutos !== null && minutos > 0 ? (
                  <Aviso tono={sueldo ? "success" : "warning"} icono="time-outline" titulo={`${Math.floor(minutos / 60)} h ${minutos % 60} min`}>
                    {sueldo ? "Con goce de sueldo." : "Sin goce de sueldo."}
                  </Aviso>
                ) : null}
                <Campo
                  rotulo="Motivo del permiso"
                  placeholder="Describe brevemente el motivo"
                  value={motivo}
                  onChangeText={setMotivo}
                  maxLength={catalogo.reglas.motivo_max_caracteres}
                  multiline
                />
                <Texto variante="secundario" color="tenue">{motivo.length}/{catalogo.reglas.motivo_max_caracteres} caracteres</Texto>
              </View>
            </Tarjeta>

            {errorFormulario ? <Aviso tono="danger" titulo="Revisa el formulario">{errorFormulario}</Aviso> : null}
            {errorCatalogo && !catalogoCache ? <Aviso tono="warning" titulo="No se pudo actualizar el catálogo">{errorCatalogo}</Aviso> : null}
            <Boton titulo="Revisar y firmar" icono="create-outline" tamano="grande" ancho onPress={solicitarFirma} />
          </>
        )}
      </ScrollConIndicador>

      <Modal visible={selector !== null} transparent animationType="slide" onRequestClose={() => setSelector(null)}>
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end", backgroundColor: tema.overlay }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel="Cerrar selector" onPress={() => setSelector(null)} />
        <View style={{ height: "75%", maxHeight: "75%", backgroundColor: tema.background, borderTopLeftRadius: Radio.lg, borderTopRightRadius: Radio.lg, padding: Espacio.lg, paddingBottom: insets.bottom + Espacio.lg, gap: Espacio.md }}>
          <Texto variante="titulo">{selector === "jefe" ? "Jefe directo" : selector === "cargo" ? "Selecciona un cargo" : "Selecciona una ubicación"}</Texto>
          <Campo placeholder="Buscar" value={buscarOpcion} onChangeText={setBuscarOpcion} icono="search-outline" />
          <FlatList
            data={opcionesVisibles}
            keyExtractor={(item) => String(item.id)}
            ItemSeparatorComponent={Separador}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" onPress={() => elegirOpcion(item)} style={{ minHeight: TactilMinimo + 8, justifyContent: "center", gap: 2 }}>
                <Texto variante="cuerpoMedio">{item.nombre}</Texto>
                {item.detalle ? <Texto variante="secundario">{item.detalle}</Texto> : null}
              </Pressable>
            )}
            ListEmptyComponent={<Texto variante="secundario">No hay resultados para esta búsqueda.</Texto>}
          />
          <Boton titulo="Cancelar" variante="secundario" onPress={() => setSelector(null)} />
        </View>
        </KeyboardAvoidingView>
      </Modal>

      <FirmaPermiso
        visible={firmaVisible}
        guardando={guardando}
        onConfirmar={confirmarFirma}
        onCerrar={() => { if (!guardando) setFirmaVisible(false); }}
      />
    </>
  );
}

function BotonSelector({ titulo, valor, onPress }: { titulo: string; valor?: string; onPress: () => void }) {
  const tema = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titulo}: ${valor ?? "Seleccionar"}`}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: TactilMinimo + 4,
        borderWidth: 1,
        borderColor: tema.borderStrong,
        borderRadius: Radio.md,
        backgroundColor: pressed ? tema.surfaceAlt : tema.surface,
        paddingHorizontal: Espacio.md,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      })}
    >
      <View style={{ gap: 2 }}>
        <Texto variante="rotulo" color="tenue">{titulo}</Texto>
        <Texto variante="cuerpoMedio">{valor ?? "Seleccionar"}</Texto>
      </View>
      <Texto color="acento">›</Texto>
    </Pressable>
  );
}

function DatoFormulario({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Texto variante="rotulo" color="tenue">{rotulo}</Texto>
      <Texto variante="cuerpoMedio">{valor}</Texto>
    </View>
  );
}
