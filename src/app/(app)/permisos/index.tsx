import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, router, type Href } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, FlatList, Pressable, RefreshControl, View } from "react-native";

import { Aviso, Cargando, Etiqueta, Tarjeta } from "@/components/ui/basicos";
import { Boton } from "@/components/ui/boton";
import { Texto } from "@/components/ui/texto";
import { Espacio, Radio } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import {
  cargarListaPermisos,
  descartarPermiso,
  recargarColaPermisos,
  useColaPermisos,
} from "@/lib/permisos";
import { useEnLinea } from "@/lib/red";
import { almacenSesion, useSesion } from "@/lib/sesion";
import type { ListaPermisos, PermisoResumen } from "@/types";

function fechaCorta(valor: string): string {
  const fecha = new Date(valor);
  if (!Number.isFinite(fecha.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-CL", { day: "2-digit", month: "short", year: "numeric" }).format(fecha);
}

function confirmarDescartar(uuid: string) {
  Alert.alert("Eliminar solicitud pendiente", "Se borrará la solicitud guardada en este teléfono.", [
    { text: "Cancelar", style: "cancel" },
    { text: "Eliminar", style: "destructive", onPress: () => {
      void descartarPermiso(uuid).catch((error: unknown) => {
        Alert.alert("No se pudo eliminar", error instanceof Error ? error.message : "Intenta nuevamente.");
      });
    } },
  ]);
}

export default function Permisos() {
  const tema = useTheme();
  const enLinea = useEnLinea();
  const { usuario } = useSesion();
  const cola = useColaPermisos();
  const [lista, setLista] = useState<ListaPermisos | null>(null);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [desdeCache, setDesdeCache] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cargandoMas, setCargandoMas] = useState(false);
  const revision = useRef(0);
  const usuarioId = usuario?.id;
  const enviados = cola.items.filter((item) => item.estado === "enviado").map((item) => item.registro_id).join(",");

  const cargar = useCallback(async (refrescar = false, pagina = 1) => {
    if (!usuarioId) return;
    const actual = ++revision.current;
    if (pagina > 1) setCargandoMas(true);
    else if (refrescar) setRefrescando(true);
    else setCargando(true);
    try {
      const resultado = await cargarListaPermisos(usuarioId, pagina);
      if (actual !== revision.current || almacenSesion.get().usuario?.id !== usuarioId) return;
      setLista((previa) => {
        if (!resultado.lista) return pagina > 1 ? previa : null;
        if (pagina === 1 || !previa) return resultado.lista;
        const registros = new Map(previa.data.map((item) => [item.id, item]));
        resultado.lista.data.forEach((item) => registros.set(item.id, item));
        return { data: [...registros.values()], meta: resultado.lista.meta };
      });
      setDesdeCache(resultado.desdeCache);
      setError(resultado.error);
      await recargarColaPermisos();
    } catch (fallo) {
      if (actual === revision.current) setError(fallo instanceof Error ? fallo.message : "No se pudo cargar el historial.");
    } finally {
      if (actual === revision.current) {
        setCargando(false);
        setRefrescando(false);
        setCargandoMas(false);
      }
    }
  }, [usuarioId]);

  useFocusEffect(useCallback(() => {
    // Volver a consultar cuando una solicitud local ya llegó al servidor.
    void cargar(Boolean(enviados));
    return () => { revision.current++; };
  }, [cargar, enviados]));

  const pendientes = cola.items.filter((item) => item.estado !== "enviado" || !lista?.data.some((permiso) => permiso.id === item.registro_id));

  return (
    <FlatList
      data={lista?.data ?? []}
      keyExtractor={(item) => String(item.id)}
      initialNumToRender={8}
      windowSize={5}
      contentContainerStyle={{ padding: Espacio.lg, paddingBottom: Espacio.xxxl, gap: Espacio.md, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={() => { void cargar(true); }} tintColor={tema.tint} />}
      ListHeaderComponent={
        <View style={{ gap: Espacio.md, marginBottom: Espacio.md }}>
          <Texto variante="titulo" color="acento">Permisos</Texto>
          <Texto variante="secundario">Solicita permisos laborales y revisa el estado de tus solicitudes.</Texto>
          {!enLinea ? (
            <Aviso tono="warning" icono="cloud-offline-outline" titulo="Sin conexión">
              Las solicitudes firmadas se conservan en este teléfono y se envían automáticamente al recuperar internet.
            </Aviso>
          ) : null}
          {desdeCache ? <Aviso tono="info" titulo="Datos guardados">Se muestra el último historial descargado.</Aviso> : null}
          {error ? <Aviso tono={lista ? "warning" : "danger"} titulo="No se pudo actualizar" accion={{ titulo: "Reintentar", onPress: () => { void cargar(true); } }}>{error}</Aviso> : null}
          {pendientes.length > 0 ? (
            <View style={{ gap: Espacio.sm }}>
              <Texto variante="subtitulo">En este teléfono</Texto>
              {pendientes.map((item) => (
                <Tarjeta key={item.uuid}>
                  <View style={{ gap: Espacio.sm }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: Espacio.sm }}>
                      <Texto variante="destacado" style={{ flex: 1 }}>
                        Permiso por {item.solicitud.unidad === "dias" ? "días" : "horas"}
                      </Texto>
                      <Etiqueta
                        texto={item.estado === "error" ? "Requiere atención" : item.estado === "enviando" ? "Enviando" : item.estado === "enviado" ? "Registrado" : "Pendiente"}
                        tono={item.estado === "error" ? "danger" : item.estado === "enviando" ? "info" : item.estado === "enviado" ? "success" : "warning"}
                      />
                    </View>
                    <Texto variante="secundario">{fechaCorta(item.creado_en)} · {item.solicitud.fecha_inicio}</Texto>
                    {item.ultimo_error ? <Texto variante="secundario" style={{ color: tema.danger }}>{item.ultimo_error}</Texto> : null}
                    {item.estado === "enviado" ? (
                      <Boton titulo="Ver solicitud registrada" variante="texto" tamano="compacto" onPress={() => router.push(`/permisos/${item.registro_id}` as Href)} />
                    ) : (
                      <Boton titulo="Eliminar solicitud" variante="texto" tamano="compacto" deshabilitado={item.estado === "enviando"} onPress={() => confirmarDescartar(item.uuid)} />
                    )}
                  </View>
                </Tarjeta>
              ))}
            </View>
          ) : null}
          <Boton titulo="Solicitar permiso" icono="add-outline" tamano="grande" ancho onPress={() => router.push("/permisos/nuevo" as Href)} />
          <Tarjeta>
            <View style={{ flexDirection: "row", alignItems: "center", gap: Espacio.md }}>
              <View style={{ width: 44, height: 44, borderRadius: Radio.md, alignItems: "center", justifyContent: "center", backgroundColor: tema.neutralSoft }}>
                <Ionicons name="calendar-outline" size={24} color={tema.textMuted} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Texto variante="destacado">Vacaciones</Texto>
                <Texto variante="secundario">Próximamente</Texto>
              </View>
              <Etiqueta texto="No disponible" />
            </View>
          </Tarjeta>
          <Texto variante="subtitulo">Solicitudes registradas</Texto>
        </View>
      }
      ListEmptyComponent={
        cargando && !lista ? <Cargando mensaje="Cargando solicitudes…" /> :
          <Tarjeta><Texto variante="secundario" style={{ textAlign: "center" }}>Todavía no tienes solicitudes registradas.</Texto></Tarjeta>
      }
      renderItem={({ item }) => <FilaPermiso permiso={item} />}
      ListFooterComponent={lista && lista.meta.pagina < lista.meta.ultima_pagina ? (
        <Boton titulo="Cargar más solicitudes" variante="secundario" cargando={cargandoMas} deshabilitado={cargando || refrescando} onPress={() => { void cargar(false, lista.meta.pagina + 1); }} />
      ) : undefined}
    />
  );
}

function FilaPermiso({ permiso }: { permiso: PermisoResumen }) {
  const tema = useTheme();
  const tonos = { pendiente: "warning", aprobado: "success", rechazado: "danger" } as const;
  const estado = { pendiente: "Pendiente", aprobado: "Aprobado", rechazado: "Rechazado" } as const;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ver permiso ${permiso.id}, ${estado[permiso.estado]}`}
      onPress={() => router.push(`/permisos/${permiso.id}` as Href)}
      style={({ pressed }) => ({
        padding: Espacio.lg,
        borderRadius: Radio.lg,
        borderWidth: 1,
        borderColor: tema.border,
        backgroundColor: pressed ? tema.surfaceAlt : tema.surface,
        marginBottom: Espacio.md,
      })}
    >
      <View style={{ gap: Espacio.sm }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: Espacio.sm }}>
          <Texto variante="destacado" style={{ flex: 1 }}>Permiso por {permiso.unidad === "dias" ? "días" : "horas"}</Texto>
          <Etiqueta texto={estado[permiso.estado]} tono={tonos[permiso.estado]} />
        </View>
        <Texto variante="secundario">{permiso.fecha_inicio.slice(0, 10)} · {permiso.con_goce ? "Con goce" : "Sin goce de sueldo"}</Texto>
        <Texto variante="secundario" numberOfLines={2}>{permiso.motivo}</Texto>
      </View>
    </Pressable>
  );
}
