import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FilaChecklist, FilaPendiente } from "@/components/filas";
import {
    Aviso,
    EstadoVacio,
    Patente,
    Tarjeta,
    TituloSeccion,
} from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Texto } from "@/components/ui/texto";
import { Espacio, Fuentes, Radio, sombra } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { refrescarCatalogo, useCatalogo } from "@/lib/catalogo";
import { sincronizar, useCola } from "@/lib/cola";
import { primerNombre } from "@/lib/formato";
import { useHistorial, useRefrescarAlVolver } from "@/lib/historial";
import { useEnLinea } from "@/lib/red";
import { useSesion } from "@/lib/sesion";
import { descripcionVehiculo } from "@/lib/vehiculos";
import type { Vehiculo } from "@/types";

export default function Inicio() {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const { usuario } = useSesion();
  const enLinea = useEnLinea();
  const { catalogo } = useCatalogo();
  const cola = useCola();
  const historial = useHistorial(null);
  const enfocada = useIsFocused();

  // Al volver a esta pestaña (por ejemplo, tras enviar un checklist) se actualiza el resumen.
  useRefrescarAlVolver(historial.refrescar);

  const recientes = vehiculosRecientes(
    [
      ...cola.items.map((i) => i.vehiculo_id),
      ...historial.registros.map((r) => r.vehiculo.id),
    ],
    catalogo?.vehiculos ?? [],
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: tema.background }}
      contentContainerStyle={{ paddingBottom: Espacio.xxxl }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={historial.refrescando}
          tintColor={tema.onPrimary}
          colors={[tema.tint]}
          onRefresh={() => {
            historial.refrescar();
            refrescarCatalogo();
            sincronizar();
          }}
        />
      }
    >
      {/* El encabezado es de color: la barra de estado va en blanco solo mientras esta pestaña está a la vista. */}
      {enfocada ? <StatusBar style="light" /> : null}

      <View
        style={[
          estilos.hero,
          { backgroundColor: tema.hero, paddingTop: insets.top + Espacio.xl },
        ]}
      >
        <View
          style={[
            estilos.adorno,
            { backgroundColor: tema.heroDeep, right: -70, top: -90 },
          ]}
        />
        <View style={estilos.heroFila}>
          <View style={{ flex: 1 }}>
            <Texto style={{ color: "rgba(255,255,255,0.8)" }}>Hola,</Texto>
            <Texto variante="titulo" color="sobrePrimario" numberOfLines={1}>
              {primerNombre(usuario?.nombre ?? "")}
            </Texto>
          </View>
          <View
            style={[
              estilos.conexion,
              { backgroundColor: "rgba(255,255,255,0.16)" },
            ]}
          >
            <View
              style={[
                estilos.punto,
                { backgroundColor: enLinea ? "#6ee7b7" : "#fcd34d" },
              ]}
            />
            <Texto
              style={{
                color: "#ffffff",
                fontSize: 12,
                fontFamily: Fuentes.medium,
              }}
            >
              {enLinea ? "En línea" : "Sin conexión"}
            </Texto>
          </View>
        </View>
      </View>

      <View style={estilos.contenido}>
        <View
          style={{ flexDirection: "row", flexWrap: "wrap", gap: Espacio.sm }}
        >
          <Boton
            titulo="Vehículos"
            icono="car-sport-outline"
            variante="secundario"
            onPress={() => router.navigate("/vehiculos")}
          />
          <Boton
            titulo="Historial"
            icono="time-outline"
            variante="secundario"
            onPress={() => router.navigate("/historial")}
          />
        </View>
        <View
          style={[
            estilos.accion,
            { backgroundColor: tema.surface, borderColor: tema.border },
            sombra(tema, 2),
          ]}
        >
          <View style={{ gap: 2 }}>
            <Texto variante="subtitulo">Nuevo checklist</Texto>
            <Texto variante="secundario">
              Escanee el código QR pegado en el vehículo para comenzar.
            </Texto>
          </View>
          <Boton
            titulo="Escanear código QR"
            icono="qr-code-outline"
            tamano="grande"
            ancho
            onPress={() => router.push("/escanear")}
          />
        </View>

        {cola.porEnviar.length > 0 ? (
          <View style={{ gap: Espacio.sm }}>
            <Aviso
              tono={cola.conError > 0 ? "danger" : "warning"}
              icono={
                cola.conError > 0 ? "alert-circle" : "cloud-upload-outline"
              }
              titulo={
                cola.porEnviar.length === 1
                  ? "1 checklist por enviar"
                  : `${cola.porEnviar.length} checklists por enviar`
              }
              accion={
                enLinea && cola.porEnviar.some((i) => i.estado === "pendiente")
                  ? {
                      titulo: "Enviar ahora",
                      onPress: () => sincronizar(),
                      cargando: cola.sincronizando,
                    }
                  : undefined
              }
            >
              {cola.conError > 0
                ? "Hay checklists que el servidor no aceptó. Ábralos para revisarlos."
                : enLinea
                  ? "Están guardados en el teléfono y se enviarán automáticamente."
                  : "Están guardados en el teléfono. Se enviarán solos cuando vuelva la conexión."}
            </Aviso>
            {cola.porEnviar.slice(0, 3).map((item) => (
              <FilaPendiente
                key={item.uuid}
                item={item}
                onPress={() => router.push(`/checklist/resultado/${item.uuid}`)}
              />
            ))}
          </View>
        ) : null}

        {historial.totales ? (
          <View style={{ flexDirection: "row", gap: Espacio.sm }}>
            <Cifra
              valor={historial.totales.total}
              rotulo="Realizados"
              icono="clipboard-outline"
            />
            <Cifra
              valor={historial.totales.pendientes}
              rotulo="En revisión"
              icono="time-outline"
            />
            <Cifra
              valor={historial.totales.aprobados}
              rotulo="Aprobados"
              icono="checkmark-circle-outline"
            />
          </View>
        ) : null}

        {recientes.length > 0 ? (
          <View style={{ gap: Espacio.md }}>
            <TituloSeccion
              titulo="Vehículos recientes"
              accion={{
                titulo: "Ver todos",
                onPress: () => router.navigate("/vehiculos"),
              }}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginHorizontal: -Espacio.lg }}
              contentContainerStyle={{
                paddingHorizontal: Espacio.lg,
                gap: Espacio.sm,
              }}
            >
              {recientes.map((vehiculo) => (
                <Pressable
                  key={vehiculo.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Abrir vehículo ${vehiculo.patente}`}
                  onPress={() => router.push(`/vehiculo/${vehiculo.id}`)}
                  style={({ pressed }) => [
                    estilos.reciente,
                    {
                      backgroundColor: pressed ? tema.surfaceAlt : tema.surface,
                      borderColor: tema.border,
                    },
                  ]}
                >
                  <Patente valor={vehiculo.patente} />
                  <Texto variante="secundario" numberOfLines={1}>
                    {descripcionVehiculo(vehiculo) || "Vehículo"}
                  </Texto>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={{ gap: Espacio.md }}>
          <TituloSeccion
            titulo="Últimos checklists"
            accion={
              historial.registros.length > 0
                ? {
                    titulo: "Ver historial",
                    onPress: () => router.navigate("/historial"),
                  }
                : undefined
            }
          />

          {historial.registros.length > 0 ? (
            historial.registros
              .slice(0, 4)
              .map((registro) => (
                <FilaChecklist
                  key={registro.id}
                  registro={registro}
                  onPress={() => router.push(`/checklist/${registro.id}`)}
                />
              ))
          ) : (
            <Tarjeta>
              <EstadoVacio
                icono="clipboard-outline"
                titulo={
                  historial.cargando ? "Cargando…" : "Aún no hay checklists"
                }
                mensaje={
                  historial.cargando
                    ? undefined
                    : (historial.error ??
                      "Los checklists que realice aparecerán aquí con su estado de revisión.")
                }
              />
            </Tarjeta>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

function Cifra({
  valor,
  rotulo,
  icono,
}: {
  valor: number;
  rotulo: string;
  icono: React.ComponentProps<typeof Ionicons>["name"];
}) {
  const tema = useTheme();

  return (
    <View
      style={[
        estilos.cifra,
        { backgroundColor: tema.surface, borderColor: tema.border },
      ]}
    >
      <Ionicons name={icono} size={18} color={tema.tint} />
      <Texto style={{ fontFamily: Fuentes.bold, fontSize: 22, lineHeight: 28 }}>
        {valor}
      </Texto>
      <Texto variante="secundario" numberOfLines={1}>
        {rotulo}
      </Texto>
    </View>
  );
}

/** Vehículos usados últimamente, sin repetir y en el orden en que se usaron. */
function vehiculosRecientes(ids: number[], vehiculos: Vehiculo[]): Vehiculo[] {
  const vistos = new Set<number>();
  const resultado: Vehiculo[] = [];

  for (const id of ids) {
    if (vistos.has(id)) continue;

    vistos.add(id);

    const vehiculo = vehiculos.find((v) => v.id === id);

    if (vehiculo) resultado.push(vehiculo);
    if (resultado.length === 6) break;
  }

  return resultado;
}

const estilos = StyleSheet.create({
  hero: {
    paddingHorizontal: Espacio.xl,
    paddingBottom: Espacio.xl,
    overflow: "hidden",
  },
  adorno: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    opacity: 0.55,
  },
  heroFila: {
    flexDirection: "row",
    alignItems: "center",
    gap: Espacio.md,
  },
  conexion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radio.pill,
  },
  punto: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  contenido: {
    paddingHorizontal: Espacio.lg,
    paddingTop: Espacio.lg,
    gap: Espacio.xxl,
  },
  accion: {
    padding: Espacio.xl,
    borderRadius: Radio.xl,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Espacio.md,
  },
  cifra: {
    flex: 1,
    padding: Espacio.md,
    borderRadius: Radio.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  reciente: {
    width: 148,
    padding: Espacio.md,
    borderRadius: Radio.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
});
