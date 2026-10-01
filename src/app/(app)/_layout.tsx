import { Stack } from 'expo-router';

import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSincronizacion } from '@/lib/sincronizacion';

export default function LayoutApp() {
  const tema = useTheme();

  useSincronizacion();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: tema.surface },
        headerTintColor: tema.tint,
        headerTitleStyle: { fontFamily: Fuentes.semibold, color: tema.text },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: tema.background },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="escanear" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      <Stack.Screen name="vehiculo/[id]" options={{ title: 'Vehículo' }} />
      <Stack.Screen name="checklist/nuevo/[vehiculoId]" options={{ title: 'Nuevo checklist' }} />
      {/* Sin gesto de volver: desde el resultado no se regresa al formulario ya enviado. */}
      <Stack.Screen name="checklist/resultado/[uuid]" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="checklist/[id]" options={{ title: 'Checklist' }} />
      <Stack.Screen name="visor" options={{ title: 'Documento' }} />
    </Stack>
  );
}
