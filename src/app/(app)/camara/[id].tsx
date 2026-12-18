import { useIsFocused, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, View } from "react-native";

import { Aviso } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { ReproduccionCamara } from "@/components/visor-camara";
import { Espacio } from "@/constants/theme";
import { useEsquema, useTheme } from "@/hooks/use-theme";
import { useEnLinea } from "@/lib/red";

export default function CamaraEnVivo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tema = useTheme();
  const esquema = useEsquema();
  const enLinea = useEnLinea();
  const enfocada = useIsFocused();
  const [activa, setActiva] = useState(AppState.currentState === "active");
  const [intento, setIntento] = useState(0);
  const visible = activa && enfocada && enLinea;

  useEffect(() => {
    const escucha = AppState.addEventListener("change", (estado) =>
      setActiva(estado === "active"),
    );
    return () => escucha.remove();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      {enfocada && esquema === "light" ? <StatusBar style="light" /> : null}
      <View style={{ padding: Espacio.lg, gap: Espacio.md }}>
        {!enLinea ? (
          <Aviso
            tono="warning"
            titulo="Sin conexión"
            icono="cloud-offline-outline"
          >
            La transmisión requiere conexión a internet.
          </Aviso>
        ) : null}
        <Boton
          titulo="Reconectar"
          icono="refresh-outline"
          variante="secundario"
          onPress={() => setIntento((valor) => valor + 1)}
          deshabilitado={!visible}
        />
      </View>
      {visible ? <ReproduccionCamara key={`${id}:${intento}`} id={id} /> : null}
    </View>
  );
}
