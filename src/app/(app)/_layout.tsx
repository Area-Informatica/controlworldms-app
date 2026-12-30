import { Stack } from "expo-router";

import { Fuentes } from "@/constants/theme";
import { useEsquema, useTheme } from "@/hooks/use-theme";
import { puedeAccederModulo } from "@/lib/modulos";
import { useSesion } from "@/lib/sesion";
import { useSincronizacion } from "@/lib/sincronizacion";

export default function LayoutApp() {
  const tema = useTheme();
  const esquema = useEsquema();
  const { usuario } = useSesion();
  const cabeceraMarca = esquema === "light" ? {
    headerStyle: { backgroundColor: tema.hero },
    headerTintColor: tema.onPrimary,
    headerTitleStyle: { fontFamily: Fuentes.semibold, color: tema.onPrimary },
  } : {};

  useSincronizacion();

  return (
    <Stack
      screenOptions={{
        orientation: "portrait_up",
        headerStyle: { backgroundColor: tema.surface },
        headerTintColor: tema.tint,
        headerTitleStyle: { fontFamily: Fuentes.semibold, color: tema.text },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: tema.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Protected guard={puedeAccederModulo(usuario, "checklist")}>
        <Stack.Screen name="vehiculos" options={{ title: "Vehículos" }} />
        <Stack.Screen name="historial" options={{ title: "Historial" }} />
        <Stack.Screen
          name="escanear"
          options={{ headerShown: false, presentation: "fullScreenModal" }}
        />
        <Stack.Screen name="vehiculo/[id]" options={{ title: "Vehículo" }} />
        <Stack.Screen
          name="checklist/nuevo/[vehiculoId]"
          options={{ title: "Nuevo checklist" }}
        />
        {/* Sin gesto de volver: desde el resultado no se regresa al formulario ya enviado. */}
        <Stack.Screen
          name="checklist/resultado/[uuid]"
          options={{ headerShown: false, gestureEnabled: false }}
        />
        <Stack.Screen name="checklist/[id]" options={{ title: "Checklist" }} />
      </Stack.Protected>
      <Stack.Protected guard={puedeAccederModulo(usuario, "camaras")}>
        <Stack.Screen
          name="camara/[id]"
          options={{ title: "Cámara en vivo", ...cabeceraMarca }}
        />
      </Stack.Protected>
      <Stack.Protected guard={puedeAccederModulo(usuario, "monitoreo_mp")}>
        <Stack.Screen name="monitoreo-mp/index" options={{ title: "Monitoreo MP", ...cabeceraMarca }} />
        <Stack.Screen name="monitoreo-mp/[id]" options={{ title: "Detalle del equipo" }} />
      </Stack.Protected>
      <Stack.Protected guard={puedeAccederModulo(usuario, "permisos")}>
        <Stack.Screen name="permisos/index" options={{ title: "Permisos", ...cabeceraMarca }} />
        <Stack.Screen name="permisos/nuevo" options={{ title: "Solicitar permiso" }} />
        <Stack.Screen name="permisos/[id]" options={{ title: "Detalle del permiso" }} />
      </Stack.Protected>
      <Stack.Screen name="visor" options={{ title: "Documento" }} />
    </Stack>
  );
}
