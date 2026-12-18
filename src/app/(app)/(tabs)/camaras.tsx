import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Pressable, SectionList, View } from "react-native";

import { renderScrollConIndicador } from "@/components/ui/desplazamiento";
import { Aviso, EstadoVacio } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Campo } from "@/components/ui/campo";
import { EncabezadoPestana } from "@/components/ui/pantalla";
import { Texto } from "@/components/ui/texto";
import { Espacio, Radio } from "@/constants/theme";
import { useEsquema, useTheme } from "@/hooks/use-theme";
import { api } from "@/lib/api";
import { filtrarGruposCamaras } from "@/lib/camaras";
import { useEnLinea } from "@/lib/red";
import type { GrupoCamaras } from "@/types";

export default function Camaras() {
  const tema = useTheme();
  const esquema = useEsquema();
  const conMarca = esquema === "light";
  const enLinea = useEnLinea();
  const [grupos, setGrupos] = useState<GrupoCamaras[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const generacion = useRef(0);

  const cargar = useCallback(async () => {
    const solicitud = ++generacion.current;
    if (!enLinea) {
      setGrupos([]);
      setCargando(false);
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const datos = await api<{ grupos: GrupoCamaras[] }>("/camaras/grupos");
      if (solicitud === generacion.current) setGrupos(datos.grupos);
    } catch (fallo) {
      if (solicitud === generacion.current) {
        setGrupos([]);
        setError(
          fallo instanceof Error
            ? fallo.message
            : "No se pudieron cargar las cámaras.",
        );
      }
    } finally {
      if (solicitud === generacion.current) setCargando(false);
    }
  }, [enLinea]);

  useFocusEffect(
    useCallback(() => {
      setGrupos([]);
      cargar();
      return () => {
        generacion.current++;
      };
    }, [cargar]),
  );

  const secciones = filtrarGruposCamaras(grupos, busqueda).map((grupo) => ({
    ...grupo,
    data: grupo.camaras,
  }));

  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      <EncabezadoPestana
        marca
        titulo="Cámaras"
        subtitulo="Grupos asignados"
        derecha={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Actualizar cámaras"
            disabled={!enLinea || cargando}
            onPress={cargar}
            style={{
              width: 48,
              height: 48,
              alignItems: "center",
              justifyContent: "center",
              opacity: !enLinea || cargando ? 0.5 : 1,
              borderRadius: Radio.md,
              backgroundColor: conMarca ? tema.heroDeep : undefined,
            }}
          >
            <Ionicons name="refresh-outline" size={24} color={conMarca ? tema.onPrimary : tema.tint} />
          </Pressable>
        }
      >
        <Campo
          accessibilityLabel="Buscar cámaras o grupos"
          icono="search-outline"
          placeholder="Buscar cámaras o grupos"
          value={busqueda}
          onChangeText={setBusqueda}
        />
      </EncabezadoPestana>
      {!enLinea ? (
        <View style={{ padding: Espacio.lg }}>
          <Aviso
            tono="warning"
            icono="cloud-offline-outline"
            titulo="Sin conexión"
          >
            Las cámaras en vivo requieren conexión a internet.
          </Aviso>
        </View>
      ) : null}
      <SectionList
        renderScrollComponent={renderScrollConIndicador}
        sections={secciones}
        keyExtractor={(camara) => String(camara.id)}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{
          paddingHorizontal: Espacio.lg,
          paddingBottom: Espacio.xxxl,
          flexGrow: 1,
        }}
        refreshing={cargando}
        onRefresh={cargar}
        initialNumToRender={8}
        windowSize={5}
        renderSectionHeader={({ section }) => (
          <View style={{ paddingVertical: Espacio.md, gap: Espacio.xs }}>
            <Texto variante="subtitulo" color={conMarca ? "acento" : undefined}>{section.nombre}</Texto>
            {section.descripcion ? (
              <Texto variante="secundario">{section.descripcion}</Texto>
            ) : null}
            <Texto variante="secundario">
              {section.data.length} cámara{section.data.length === 1 ? "" : "s"}
            </Texto>
          </View>
        )}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ver cámara ${item.nombre}`}
            onPress={() =>
              router.push({ pathname: "/camara/[id]", params: { id: item.id } })
            }
            style={({ pressed }) => ({
              minHeight: 72,
              padding: Espacio.md,
              marginBottom: Espacio.sm,
              borderRadius: 8,
              backgroundColor: pressed ? tema.surfaceAlt : tema.surface,
              flexDirection: "row",
              alignItems: "center",
              gap: Espacio.md,
            })}
          >
            <Ionicons name="videocam-outline" size={24} color={tema.tint} />
            <View style={{ flex: 1, gap: Espacio.xs }}>
              <Texto variante="cuerpoMedio">{item.nombre}</Texto>
              {item.ubicacion ? (
                <Texto variante="secundario">{item.ubicacion}</Texto>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={20} color={tema.textMuted} />
          </Pressable>
        )}
        ListEmptyComponent={
          cargando ? (
            <ActivityIndicator
              color={tema.tint}
              style={{ margin: Espacio.xxl }}
            />
          ) : enLinea ? (
            <View style={{ gap: Espacio.lg }}>
              <EstadoVacio
                icono={error ? "alert-circle-outline" : "videocam-outline"}
                titulo={
                  error
                    ? "No se pudieron cargar las cámaras"
                    : busqueda
                      ? "Sin resultados"
                      : "Sin cámaras disponibles"
                }
                mensaje={
                  error ??
                  (busqueda
                    ? "No hay coincidencias con su búsqueda."
                    : "No tiene cámaras activas en sus grupos asignados.")
                }
              />
              {error ? (
                <Boton
                  titulo="Reintentar"
                  icono="refresh-outline"
                  variante="secundario"
                  onPress={cargar}
                />
              ) : null}
            </View>
          ) : undefined
        }
      />
    </View>
  );
}
