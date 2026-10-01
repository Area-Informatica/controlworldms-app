import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';

import type { NombreIcono } from '@/components/ui/boton';
import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCola } from '@/lib/cola';

function IconoPestana({ nombre, color }: { nombre: NombreIcono; color: ColorValue }) {
  return <Ionicons name={nombre} size={24} color={color as string} />;
}

export default function LayoutTabs() {
  const tema = useTheme();
  const { porEnviar } = useCola();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tema.tint,
        tabBarInactiveTintColor: tema.textMuted,
        tabBarStyle: { backgroundColor: tema.surface, borderTopColor: tema.border },
        tabBarLabelStyle: { fontFamily: Fuentes.medium, fontSize: 11 },
        tabBarHideOnKeyboard: true,
      }}>
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: ({ color, focused }) => <IconoPestana nombre={focused ? 'home' : 'home-outline'} color={color} /> }} />
      <Tabs.Screen name="vehiculos" options={{ title: 'Vehículos', tabBarIcon: ({ color, focused }) => <IconoPestana nombre={focused ? 'car-sport' : 'car-sport-outline'} color={color} /> }} />
      <Tabs.Screen
        name="historial"
        options={{
          title: 'Historial',
          tabBarIcon: ({ color, focused }) => <IconoPestana nombre={focused ? 'clipboard' : 'clipboard-outline'} color={color} />,
          // Checklists guardados en el teléfono que todavía no llegan al servidor.
          tabBarBadge: porEnviar.length || undefined,
          tabBarBadgeStyle: { backgroundColor: tema.warning, color: '#ffffff', fontFamily: Fuentes.semibold, fontSize: 11 },
        }}
      />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: ({ color, focused }) => <IconoPestana nombre={focused ? 'person-circle' : 'person-circle-outline'} color={color} /> }} />
    </Tabs>
  );
}
