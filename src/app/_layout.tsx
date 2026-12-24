// Cada peso se importa desde su carpeta: el índice del paquete arrastraría los 18 archivos de la familia.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Appearance, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AparienciaInicial } from '@/components/ui/apariencia';
import { useEsquema, usePreferenciaTema, useTheme } from '@/hooks/use-theme';
import { ProveedorSesion, useSesion } from '@/lib/sesion';

SplashScreen.preventAutoHideAsync();

export default function Raiz() {
  const preferencia = usePreferenciaTema();
  const [fuentesListas, errorFuentes] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(preferencia);
  }, [preferencia]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ProveedorSesion>
        {/* Si las fuentes fallan se sigue con la del sistema: no es motivo para bloquear la app. */}
        <Navegacion fuentesListas={fuentesListas || !!errorFuentes} />
      </ProveedorSesion>
    </GestureHandlerRootView>
  );
}

function Navegacion({ fuentesListas }: { fuentesListas: boolean }) {
  const { usuario, cargando } = useSesion();
  const esquema = useEsquema();
  const tema = useTheme();
  const listo = fuentesListas && !cargando;

  useEffect(() => {
    if (listo) SplashScreen.hideAsync();
  }, [listo]);

  if (!listo) return null;

  const base = esquema === 'dark' ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: tema.tint,
          background: tema.background,
          card: tema.surface,
          text: tema.text,
          border: tema.border,
        },
      }}>
      <StatusBar style={esquema === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, orientation: 'portrait_up' }}>
        <Stack.Protected guard={!!usuario}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!usuario}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
      <AparienciaInicial />
    </ThemeProvider>
  );
}
