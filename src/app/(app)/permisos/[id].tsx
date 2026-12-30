import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { Aviso, Cargando, Dato, Tarjeta } from "@/components/ui/basicos";
import { ScrollConIndicador } from "@/components/ui/desplazamiento";
import { Texto } from "@/components/ui/texto";
import { Espacio } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { api, ApiError } from "@/lib/api";
import { leerCache, guardarCache } from "@/lib/db";
import { useSesion } from "@/lib/sesion";
import type { PermisoResumen } from "@/types";

function fechaLegible(valor: string): string {
  const fecha = new Date(valor);
  return Number.isFinite(fecha.getTime())
    ? new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short" }).format(fecha)
    : valor;
}

function diaLegible(valor: string): string {
  return valor.slice(0, 10).split("-").reverse().join("/");
}

export default function DetallePermiso() {
  const tema = useTheme();
  const { usuario } = useSesion();
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = Number(idParam);
  const [permiso, setPermiso] = useState<PermisoResumen | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const usuarioId = usuario?.id;
  const idValido = Number.isSafeInteger(id) && id > 0;

  useFocusEffect(useCallback(() => {
    let vigente = true;
    if (!usuarioId || !idValido) return;
    const clave = `permisos:detalle:${usuarioId}:${id}`;
    async function cargar() {
    try {
      const cache = revision === 0 ? await leerCache<PermisoResumen>(clave) : null;
      if (!vigente) return;
      if (cache) setPermiso(cache.valor);
      const respuesta = await api<{ permiso: PermisoResumen }>(`/permisos/${id}`);
      if (!vigente) return;
      setPermiso(respuesta.permiso);
      setError(null);
      await guardarCache(clave, respuesta.permiso);
    } catch (fallo) {
      if (!vigente) return;
      if (!(fallo instanceof ApiError && fallo.sinConexion)) setPermiso(null);
      setError(fallo instanceof Error ? fallo.message : "No se pudo cargar el permiso.");
    } finally {
      if (vigente) setCargando(false);
    }
    }
    void cargar();
    return () => { vigente = false; };
  }, [id, idValido, usuarioId, revision]));

  if (!idValido) return <Aviso tono="danger" titulo="No se pudo abrir el permiso">El identificador del permiso no es válido.</Aviso>;

  if (cargando && !permiso) return <Cargando mensaje="Cargando permiso…" />;

  return (
    <ScrollConIndicador style={{ flex: 1, backgroundColor: tema.background }} contentContainerStyle={{ padding: Espacio.lg, paddingBottom: Espacio.xxxl, gap: Espacio.md }}>
      {error ? <Aviso tono={permiso ? "warning" : "danger"} titulo={permiso ? "Mostrando datos guardados" : "No se pudo abrir el permiso"} accion={{ titulo: "Reintentar", onPress: () => { setCargando(true); setRevision((previa) => previa + 1); } }}>{error}</Aviso> : null}
      {permiso ? (
        <>
          <Texto variante="titulo" color="acento">Permiso {permiso.id}</Texto>
          <Tarjeta>
            <View style={{ gap: Espacio.md }}>
              <Dato rotulo="Estado" valor={permiso.estado === "pendiente" ? "Pendiente" : permiso.estado === "aprobado" ? "Aprobado" : "Rechazado"} />
              <Dato rotulo="Trabajador" valor={permiso.solicitante.nombre} />
              <Dato rotulo="RUT" valor={permiso.rut} />
              <Dato rotulo="Cargo" valor={permiso.cargo} />
              <Dato rotulo="Ubicación" valor={permiso.ubicacion} />
              <Dato rotulo="Jefe directo" valor={permiso.jefe_directo.nombre} />
              <Dato rotulo="Período" valor={permiso.unidad === "dias"
                ? `${diaLegible(permiso.fecha_inicio)} – ${diaLegible(permiso.fecha_fin_inclusiva)}`
                : `${fechaLegible(permiso.fecha_inicio)} – ${fechaLegible(permiso.fecha_fin)}`} />
              <Dato rotulo="Remuneración" valor={permiso.con_goce ? "Con goce de sueldo" : "Sin goce de sueldo"} />
              <Dato rotulo="Motivo" valor={permiso.motivo} />
              {permiso.motivo_rechazo ? <Dato rotulo="Motivo del rechazo" valor={permiso.motivo_rechazo} /> : null}
              <Dato rotulo="Solicitado" valor={fechaLegible(permiso.creado_en)} />
              {permiso.resuelto_en ? <Dato rotulo="Resuelto" valor={fechaLegible(permiso.resuelto_en)} /> : null}
            </View>
          </Tarjeta>
        </>
      ) : null}
      {cargando ? <Cargando mensaje="Actualizando…" /> : null}
    </ScrollConIndicador>
  );
}
