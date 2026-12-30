import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect, type Href } from "expo-router";
import { useCallback, useState } from "react";
import { AppState, Pressable, View, type ViewStyle } from "react-native";

import { ScrollConIndicador } from "@/components/ui/desplazamiento";
import { EstadoVacio } from "@/components/ui/basicos";
import { EncabezadoPestana } from "@/components/ui/pantalla";
import { Texto } from "@/components/ui/texto";
import { Espacio, Radio } from "@/constants/theme";
import { useEsquema, useTheme } from "@/hooks/use-theme";
import { primerNombre, saludoPorHora } from "@/lib/formato";
import { puedeAccederModulo } from "@/lib/modulos";
import { useEnLinea } from "@/lib/red";
import { useSesion } from "@/lib/sesion";

export default function Inicio() {
  const tema = useTheme();
  const esquema = useEsquema();
  const { usuario } = useSesion();
  const [saludo, setSaludo] = useState(saludoPorHora);
  const nombre = primerNombre(usuario?.nombre ?? "");
  const enLinea = useEnLinea();
  const checklist = puedeAccederModulo(usuario, "checklist");
  const camaras = puedeAccederModulo(usuario, "camaras");
  const monitoreo = puedeAccederModulo(usuario, "monitoreo_mp");
  const permisos = puedeAccederModulo(usuario, "permisos");

  useFocusEffect(useCallback(() => {
    const actualizarSaludo = () => setSaludo(saludoPorHora());
    actualizarSaludo();
    const reloj = setInterval(actualizarSaludo, 60000);
    const cambio = AppState.addEventListener("change", (estado) => {
      if (estado === "active") actualizarSaludo();
    });
    return () => { clearInterval(reloj); cambio.remove(); };
  }, []));

  const estiloIcono: ViewStyle | undefined = esquema === "light" ? {
    width: 48,
    height: 48,
    borderRadius: Radio.md,
    backgroundColor: tema.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  } : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      <EncabezadoPestana
        marca
        titulo="Control WorldMS"
        subtitulo={nombre ? `${saludo}, ${nombre}` : saludo}
      />
      <ScrollConIndicador
        contentContainerStyle={{
          padding: Espacio.lg,
          gap: Espacio.lg,
          paddingBottom: Espacio.xxxl,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: Espacio.sm,
          }}
        >
          <Ionicons
            name={enLinea ? "wifi" : "cloud-offline-outline"}
            size={20}
            color={enLinea ? tema.success : tema.warning}
          />
          <Texto variante="secundario">
            {enLinea ? "En línea" : "Sin conexión"}
          </Texto>
        </View>
        <Texto variante="subtitulo" color={esquema === "light" ? "acento" : undefined}>Módulos</Texto>
        {checklist ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir Checklist"
            onPress={() => router.navigate("./checklists")}
            style={({ pressed }) => ({
              padding: Espacio.lg,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: tema.border,
              backgroundColor: pressed ? tema.surfaceAlt : tema.surface,
              flexDirection: "row",
              alignItems: "center",
              gap: Espacio.md,
            })}
          >
            <View style={estiloIcono}><Ionicons name="clipboard-outline" size={28} color={tema.tint} /></View>
            <View style={{ flex: 1, gap: Espacio.xs }}>
              <Texto variante="destacado">Checklist</Texto>
              <Texto variante="secundario">Vehículos y documentación</Texto>
            </View>
            <Ionicons name="chevron-forward" size={20} color={tema.textMuted} />
          </Pressable>
        ) : null}
        {camaras ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir Cámaras"
            onPress={() => router.navigate("./camaras")}
            style={({ pressed }) => ({
              padding: Espacio.lg,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: tema.border,
              backgroundColor: pressed ? tema.surfaceAlt : tema.surface,
              flexDirection: "row",
              alignItems: "center",
              gap: Espacio.md,
            })}
          >
            <View style={estiloIcono}><Ionicons name="videocam-outline" size={28} color={tema.tint} /></View>
            <View style={{ flex: 1, gap: Espacio.xs }}>
              <Texto variante="destacado">Cámaras</Texto>
              <Texto variante="secundario">
                {enLinea
                  ? "Grupos y transmisiones en vivo"
                  : "Requiere conexión"}
              </Texto>
            </View>
            <Ionicons name="chevron-forward" size={20} color={tema.textMuted} />
          </Pressable>
        ) : null}
        {monitoreo ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir Monitoreo MP"
            onPress={() => router.push("/monitoreo-mp" as Href)}
            style={({ pressed }) => ({
              padding: Espacio.lg,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: tema.border,
              backgroundColor: pressed ? tema.surfaceAlt : tema.surface,
              flexDirection: "row",
              alignItems: "center",
              gap: Espacio.md,
            })}
          >
            <View style={estiloIcono}><Ionicons name="cloud-outline" size={28} color={tema.tint} /></View>
            <View style={{ flex: 1, gap: Espacio.xs }}>
              <Texto variante="destacado">Monitoreo MP</Texto>
              <Texto variante="secundario">{enLinea ? "Material particulado" : "Requiere conexión"}</Texto>
            </View>
            <Ionicons name="chevron-forward" size={20} color={tema.textMuted} />
          </Pressable>
        ) : null}
        {permisos ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir Permisos"
            onPress={() => router.push("/permisos" as Href)}
            style={({ pressed }) => ({
              padding: Espacio.lg,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: tema.border,
              backgroundColor: pressed ? tema.surfaceAlt : tema.surface,
              flexDirection: "row",
              alignItems: "center",
              gap: Espacio.md,
            })}
          >
            <View style={estiloIcono}><Ionicons name="document-text-outline" size={28} color={tema.tint} /></View>
            <View style={{ flex: 1, gap: Espacio.xs }}>
              <Texto variante="destacado">Permisos</Texto>
              <Texto variante="secundario">Solicitudes laborales y seguimiento</Texto>
            </View>
            <Ionicons name="chevron-forward" size={20} color={tema.textMuted} />
          </Pressable>
        ) : null}
        {!checklist && !camaras && !monitoreo && !permisos ? (
          <EstadoVacio
            icono="lock-closed-outline"
            titulo="Sin módulos habilitados"
            mensaje="Su cuenta no tiene acceso a módulos."
          />
        ) : null}
      </ScrollConIndicador>
    </View>
  );
}
