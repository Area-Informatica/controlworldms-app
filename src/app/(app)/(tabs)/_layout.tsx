import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";

import type { NombreIcono } from "@/components/ui/boton";
import { Fuentes } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useCola } from "@/lib/cola";
import { puedeAccederModulo } from "@/lib/modulos";
import { useSesion } from "@/lib/sesion";

function IconoPestana({
  nombre,
  color,
}: {
  nombre: NombreIcono;
  color: ColorValue;
}) {
  return <Ionicons name={nombre} size={24} color={color as string} />;
}

export default function LayoutTabs() {
  const tema = useTheme();
  const { porEnviar } = useCola();
  const { usuario } = useSesion();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tema.tint,
        tabBarInactiveTintColor: tema.textMuted,
        tabBarStyle: {
          backgroundColor: tema.surface,
          borderTopColor: tema.border,
        },
        tabBarLabelStyle: { fontFamily: Fuentes.medium, fontSize: 11 },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Inicio",
          tabBarIcon: ({ color, focused }) => (
            <IconoPestana
              nombre={focused ? "home" : "home-outline"}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Protected guard={puedeAccederModulo(usuario, "checklist")}>
        <Tabs.Screen
          name="checklists"
          options={{
            title: "Checklist",
            tabBarBadge: porEnviar.length || undefined,
            tabBarIcon: ({ color, focused }) => (
              <IconoPestana
                nombre={focused ? "clipboard" : "clipboard-outline"}
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="vehiculos"
          options={{ title: "Vehículos", href: null }}
        />
        <Tabs.Screen
          name="historial"
          options={{
            title: "Historial",
            href: null,
            tabBarIcon: ({ color, focused }) => (
              <IconoPestana
                nombre={focused ? "clipboard" : "clipboard-outline"}
                color={color}
              />
            ),
            // Checklists guardados en el teléfono que todavía no llegan al servidor.
            tabBarBadge: porEnviar.length || undefined,
            tabBarBadgeStyle: {
              backgroundColor: tema.warning,
              color: "#ffffff",
              fontFamily: Fuentes.semibold,
              fontSize: 11,
            },
          }}
        />
      </Tabs.Protected>
      <Tabs.Protected guard={puedeAccederModulo(usuario, "camaras")}>
        <Tabs.Screen
          name="camaras"
          options={{
            title: "Cámaras",
            tabBarIcon: ({ color, focused }) => (
              <IconoPestana
                nombre={focused ? "videocam" : "videocam-outline"}
                color={color}
              />
            ),
          }}
        />
      </Tabs.Protected>
      <Tabs.Screen
        name="perfil"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color, focused }) => (
            <IconoPestana
              nombre={focused ? "person-circle" : "person-circle-outline"}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}
