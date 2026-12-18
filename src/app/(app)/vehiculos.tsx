import { router } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Platform, RefreshControl, View } from "react-native";

import { renderScrollConIndicador } from "@/components/ui/desplazamiento";
import { FilaVehiculo } from "@/components/filas";
import { Aviso, Cargando, EstadoVacio } from "@/components/ui/basicos";
import { BotonIcono } from "@/components/ui/boton";
import { Campo } from "@/components/ui/campo";
import { EncabezadoPestana } from "@/components/ui/pantalla";
import { Texto } from "@/components/ui/texto";
import { Espacio } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { refrescarCatalogo, useCatalogo } from "@/lib/catalogo";
import { haceCuanto } from "@/lib/formato";
import { useEnLinea } from "@/lib/red";
import { filtrarVehiculos } from "@/lib/vehiculos";
import type { Vehiculo } from "@/types";

export default function Vehiculos() {
  const tema = useTheme();
  const enLinea = useEnLinea();
  const { catalogo, actualizadoEn, iniciando, actualizando, error } =
    useCatalogo();
  const [busqueda, setBusqueda] = useState("");

  const vehiculos = filtrarVehiculos(catalogo?.vehiculos ?? [], busqueda);

  const dibujarVehiculo = useCallback(
    ({ item }: { item: Vehiculo }) => (
      <FilaVehiculo
        vehiculo={item}
        onPress={() => router.push(`/vehiculo/${item.id}`)}
      />
    ),
    [],
  );

  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      <EncabezadoPestana
        bajoBarra
        titulo="Vehículos"
        subtitulo="Consulte la documentación de cada vehículo"
        derecha={
          <BotonIcono
            icono="qr-code-outline"
            etiqueta="Escanear código QR"
            color={tema.onPrimary}
            fondo={tema.primary}
            tamano={48}
            onPress={() => router.push("/escanear")}
          />
        }
      >
        <Campo
          icono="search-outline"
          placeholder="Buscar por patente, marca o modelo"
          value={busqueda}
          onChangeText={setBusqueda}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel="Buscar vehículo"
        />
      </EncabezadoPestana>

      {!catalogo ? (
        iniciando || actualizando ? (
          <Cargando mensaje="Descargando vehículos…" />
        ) : (
          <EstadoVacio
            icono="cloud-offline-outline"
            titulo="No hay vehículos descargados"
            mensaje={
              error ??
              "Conéctese a internet para descargar los vehículos y sus documentos."
            }
            accion={{
              titulo: "Reintentar",
              icono: "refresh",
              onPress: () => refrescarCatalogo(),
            }}
          />
        )
      ) : (
        <FlatList
          renderScrollComponent={renderScrollConIndicador}
          data={vehiculos}
          keyExtractor={(v) => String(v.id)}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            paddingHorizontal: Espacio.lg,
            paddingBottom: Espacio.xxxl,
            gap: Espacio.md,
            flexGrow: 1,
          }}
          initialNumToRender={8}
          maxToRenderPerBatch={6}
          windowSize={7}
          removeClippedSubviews={Platform.OS === "android"}
          refreshControl={
            <RefreshControl
              refreshing={actualizando}
              tintColor={tema.tint}
              colors={[tema.tint]}
              onRefresh={async () => {
                await refrescarCatalogo();
              }}
            />
          }
          ListHeaderComponent={
            <View style={{ gap: Espacio.md }}>
              {!enLinea ? (
                <Aviso tono="warning" icono="cloud-offline-outline">
                  Sin conexión. Se muestran los datos guardados en el teléfono.
                </Aviso>
              ) : null}
              {actualizadoEn ? (
                <Texto variante="secundario" color="tenue">
                  Datos actualizados {haceCuanto(actualizadoEn)}
                </Texto>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            busqueda ? (
              <EstadoVacio
                icono="search-outline"
                titulo="Sin resultados"
                mensaje={`No hay vehículos que coincidan con "${busqueda}".`}
              />
            ) : (
              // El servidor explica por qué no alcanza ninguno (sin proyectos asignados). El
              // checklist no depende de esto, así que se ofrece escanear igual.
              <EstadoVacio
                icono={
                  catalogo.sin_acceso ? "lock-closed-outline" : "car-outline"
                }
                titulo={
                  catalogo.sin_acceso
                    ? "Sin vehículos asignados"
                    : "No hay vehículos disponibles"
                }
                mensaje={
                  catalogo.sin_acceso ??
                  "No hay vehículos activos para mostrar."
                }
                accion={
                  catalogo.sin_acceso
                    ? {
                        titulo: "Hacer un checklist",
                        icono: "qr-code-outline",
                        onPress: () => router.push("/escanear"),
                      }
                    : undefined
                }
              />
            )
          }
          ListFooterComponent={
            vehiculos.length > 0 ? (
              <Texto
                variante="secundario"
                color="tenue"
                style={{ textAlign: "center", marginTop: Espacio.sm }}
              >
                {vehiculos.length === 1
                  ? "1 vehículo"
                  : `${vehiculos.length} vehículos`}
              </Texto>
            ) : undefined
          }
          renderItem={dibujarVehiculo}
        />
      )}
    </View>
  );
}
