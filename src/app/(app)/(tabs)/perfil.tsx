import Ionicons from "@expo/vector-icons/Ionicons";
import Constants from "expo-constants";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { ScrollConIndicador } from "@/components/ui/desplazamiento";
import { Chip, Etiqueta, Separador, Tarjeta } from "@/components/ui/basicos";
import { Boton, type NombreIcono } from "@/components/ui/boton";
import { EncabezadoPestana } from "@/components/ui/pantalla";
import { Texto } from "@/components/ui/texto";
import { Espacio, Fuentes } from "@/constants/theme";
import { guardarPreferenciaTema, useEsquema, usePreferenciaTema, useTheme, type PreferenciaTema } from "@/hooks/use-theme";
import { useCatalogo } from "@/lib/catalogo";
import { sincronizar, useCola } from "@/lib/cola";
import { estadoDemoRecursos, guardarDemoRecursos, obtenerServidor } from "@/lib/config";
import { borrarDescargados, espacioDescargado } from "@/lib/documentos";
import { haceCuanto, iniciales, tamano } from "@/lib/formato";
import { puedeAccederModulo } from "@/lib/modulos";
import { useEnLinea } from "@/lib/red";
import { useSesion } from "@/lib/sesion";

const OPCIONES_TEMA: { valor: PreferenciaTema; texto: string }[] = [
  { valor: "auto", texto: "Sistema" },
  { valor: "light", texto: "Claro" },
  { valor: "dark", texto: "Oscuro" },
];

export default function Perfil() {
  const tema = useTheme();
  const esquema = useEsquema();
  const colorSeccion = esquema === "light" ? "acento" : undefined;
  const preferenciaTema = usePreferenciaTema();
  const { usuario, salir } = useSesion();
  const enLinea = useEnLinea();
  const { catalogo, actualizadoEn, actualizando } = useCatalogo();
  const cola = useCola();
  const [documentos, setDocumentos] = useState({ cantidad: 0, bytes: 0 });
  const [saliendo, setSaliendo] = useState(false);
  const [demo, setDemo] = useState(estadoDemoRecursos);

  useFocusEffect(
    useCallback(() => {
      setDocumentos(espacioDescargado());
      setDemo(estadoDemoRecursos());
    }, []),
  );

  function cambiarDemostracion() {
    try {
      guardarDemoRecursos(demo !== "activa");
      setDemo(estadoDemoRecursos());
    } catch {
      Alert.alert("Demostración", "No se pudo guardar la preferencia en este teléfono.");
    }
  }

  function cambiarTema(preferencia: PreferenciaTema) {
    try {
      guardarPreferenciaTema(preferencia);
    } catch {
      Alert.alert("Apariencia", "No se pudo guardar la preferencia en este teléfono.");
    }
  }

  function confirmarSalida() {
    const pendientes = cola.porEnviar.length;

    Alert.alert(
      "Cerrar sesión",
      pendientes > 0
        ? `Tiene ${pendientes === 1 ? "1 registro" : `${pendientes} registros`} sin enviar. Quedarán guardados en este teléfono y se enviarán cuando vuelva a ingresar con su cuenta.`
        : "¿Desea cerrar su sesión en este teléfono?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Cerrar sesión",
          style: "destructive",
          onPress: async () => {
            setSaliendo(true);
            await salir();
          },
        },
      ],
    );
  }

  function confirmarBorradoDocumentos() {
    Alert.alert(
      "Borrar archivos descargados",
      "Se liberará el espacio en el teléfono. Podrá volver a descargarlos cuando tenga conexión.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Borrar",
          style: "destructive",
          onPress: () => {
            borrarDescargados();
            setDocumentos(espacioDescargado());
          },
        },
      ],
    );
  }

  if (!usuario) return null;

  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      <EncabezadoPestana titulo="Perfil" marca />

      <ScrollConIndicador
        contentContainerStyle={{
          paddingHorizontal: Espacio.lg,
          paddingTop: esquema === "light" ? Espacio.md : 0,
          paddingBottom: Espacio.xxxl,
          gap: Espacio.lg,
        }}
      >
        <Tarjeta style={esquema === "light" ? { borderColor: tema.primaryBorder } : undefined}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: Espacio.lg,
            }}
          >
            <View style={[estilos.avatar, { backgroundColor: tema.primary }]}>
              <Texto
                style={{
                  color: tema.onPrimary,
                  fontFamily: Fuentes.bold,
                  fontSize: 22,
                }}
              >
                {iniciales(usuario.nombre)}
              </Texto>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Texto variante="destacado">{usuario.nombre}</Texto>
              <Texto variante="secundario" numberOfLines={1}>
                {usuario.email}
              </Texto>
              {usuario.roles.length > 0 ? (
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: 6,
                    marginTop: 4,
                  }}
                >
                  {usuario.roles.slice(0, 3).map((rol) => (
                    <Etiqueta key={rol} texto={rol} tono="primary" />
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        </Tarjeta>

        <View style={{ gap: Espacio.sm }}>
          <Texto variante="rotulo" color={colorSeccion}>Conectividad</Texto>
          <Tarjeta relleno={0}>
            <Opcion
              icono={enLinea ? "wifi" : "cloud-offline-outline"}
              titulo={enLinea ? "Con conexión" : "Sin conexión"}
              detalle={
                enLinea
                  ? "Servidor disponible mediante internet."
                  : "Solo están disponibles los datos guardados en este teléfono."
              }
            />
          </Tarjeta>
        </View>

        <View style={{ gap: Espacio.sm }}>
          <Texto variante="rotulo" color={colorSeccion}>Módulos disponibles</Texto>
          <Tarjeta relleno={0}>
            {puedeAccederModulo(usuario, "checklist") ? (
              <Opcion
                icono="clipboard-outline"
                titulo="Checklist"
                detalle="Vehículos y documentación"
              />
            ) : null}
            {puedeAccederModulo(usuario, "camaras") ? (
              <Opcion
                icono="videocam-outline"
                titulo="Cámaras"
                detalle="Acceso a sus grupos asignados · requiere conexión"
              />
            ) : null}
            {puedeAccederModulo(usuario, "monitoreo_mp") ? (
              <Opcion
                icono="cloud-outline"
                titulo="Monitoreo MP"
                detalle="Equipos autorizados · requiere conexión"
              />
            ) : null}
            {!puedeAccederModulo(usuario, "checklist") &&
            !puedeAccederModulo(usuario, "camaras") &&
            !puedeAccederModulo(usuario, "monitoreo_mp") ? (
              <Opcion
                icono="lock-closed-outline"
                titulo="Sin módulos habilitados"
                detalle="Su cuenta no tiene acceso a módulos."
              />
            ) : null}
          </Tarjeta>
        </View>

        {puedeAccederModulo(usuario, "checklist") ? (
          <View style={{ gap: Espacio.sm }}>
            <Texto variante="rotulo" color={colorSeccion}>Checklist</Texto>
            <Tarjeta relleno={0}>
              <Opcion
                icono="cloud-upload-outline"
                titulo="Checklists por enviar"
                detalle={
                  cola.porEnviar.length === 0
                    ? "Todo enviado"
                    : `${cola.porEnviar.length} guardado${cola.porEnviar.length === 1 ? "" : "s"} en este teléfono`
                }
                accion={
                  cola.porEnviar.some((i) => i.estado === "pendiente")
                    ? {
                        titulo: "Enviar",
                        onPress: () => sincronizar(),
                        cargando: cola.sincronizando,
                        deshabilitado: !enLinea,
                      }
                    : undefined
                }
              />
              <Separador />
              <Opcion
                icono="car-sport-outline"
                titulo="Vehículos y plantillas"
                detalle={
                  catalogo
                    ? `${catalogo.vehiculos.length} vehículos · ${catalogo.plantillas.length} plantillas · ${
                        actualizando
                          ? "actualizando…"
                          : `actualizado ${haceCuanto(actualizadoEn)}`
                      }`
                    : actualizando
                      ? "Descargando…"
                      : "Se descargan al tener conexión"
                }
              />
            </Tarjeta>
          </View>
        ) : null}

        <View style={{ gap: Espacio.sm }}>
          <Texto variante="rotulo" color={colorSeccion}>Almacenamiento</Texto>
          <Tarjeta relleno={0}>
            <Opcion
              icono="document-text-outline"
              titulo="Archivos descargados"
              detalle={
                documentos.cantidad === 0
                  ? "No hay archivos guardados en este teléfono."
                  : `${documentos.cantidad} archivo${documentos.cantidad === 1 ? "" : "s"} · ${tamano(documentos.bytes)} · disponibles sin conexión`
              }
              accion={
                documentos.cantidad > 0
                  ? { titulo: "Borrar", onPress: confirmarBorradoDocumentos }
                  : undefined
              }
            />
          </Tarjeta>
        </View>

        <View style={{ gap: Espacio.sm }}>
          <Texto variante="rotulo" color={colorSeccion}>Aplicación</Texto>
          <Tarjeta relleno={0}>
            <View style={{ padding: Espacio.lg, gap: Espacio.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: Espacio.md }}>
                <Ionicons name="contrast-outline" size={22} color={tema.tint} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Texto variante="cuerpoMedio">Apariencia</Texto>
                  <Texto variante="secundario">Sistema sigue la configuración del teléfono.</Texto>
                </View>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: Espacio.sm }}>
                {OPCIONES_TEMA.map(({ valor, texto }) => (
                  <Chip key={valor} texto={texto} activo={preferenciaTema === valor} onPress={() => cambiarTema(valor)} />
                ))}
              </View>
            </View>
            <Separador />
            <Opcion
              icono="server-outline"
              titulo="Servidor"
              detalle={
                obtenerServidor().replace(/^https?:\/\//, "") ||
                "Sin configurar"
              }
            />
            {__DEV__ ? (
              <>
                <Separador />
                <Opcion
                  icono="flask-outline"
                  titulo="Demostración"
                  detalle={
                    demo === "activa" ? "Activa · Monitoreo MP y Cámaras utilizan lecturas e imágenes de muestra."
                      : demo === "servidor-externo" ? "Seleccione el servidor local en la pantalla de ingreso."
                        : "Desactivada · Active para utilizar lecturas e imágenes de muestra en Monitoreo MP y Cámaras."
                  }
                  accion={demo === "servidor-externo" ? undefined : {
                    titulo: demo === "activa" ? "Desactivar" : "Activar",
                    onPress: cambiarDemostracion,
                  }}
                />
              </>
            ) : null}
            <Separador />
            <Opcion
              icono="information-circle-outline"
              titulo="Versión"
              detalle={Constants.expoConfig?.version ?? "—"}
            />
          </Tarjeta>
        </View>

        <Boton
          titulo="Cerrar sesión"
          icono="log-out-outline"
          variante="peligro"
          onPress={confirmarSalida}
          cargando={saliendo}
          ancho
        />
      </ScrollConIndicador>
    </View>
  );
}

function Opcion({
  icono,
  titulo,
  detalle,
  accion,
}: {
  icono: NombreIcono;
  titulo: string;
  detalle: string;
  accion?: {
    titulo: string;
    onPress: () => void;
    cargando?: boolean;
    deshabilitado?: boolean;
  };
}) {
  const tema = useTheme();

  return (
    <View style={estilos.opcion}>
      <Ionicons name={icono} size={22} color={tema.tint} />
      <View style={{ flex: 1, gap: 2 }}>
        <Texto variante="cuerpoMedio">{titulo}</Texto>
        <Texto variante="secundario">{detalle}</Texto>
      </View>
      {accion ? (
        <Boton
          titulo={accion.titulo}
          variante="secundario"
          tamano="compacto"
          onPress={accion.onPress}
          cargando={accion.cargando}
          deshabilitado={accion.deshabilitado}
        />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  opcion: {
    flexDirection: "row",
    alignItems: "center",
    gap: Espacio.md,
    padding: Espacio.lg,
  },
});
