import { File } from "expo-file-system";
import { crearAlmacen, useAlmacen } from "@/lib/almacen";
import { api, ApiError, obtenerToken } from "@/lib/api";
import { borrarCarpeta, existeArchivo } from "@/lib/archivos";
import { guardarCache, leerCache, obtenerDb } from "@/lib/db";
import { almacenSesion } from "@/lib/sesion";
import type {
  CatalogoPermisos,
  EstadoEnvioPermiso,
  ListaPermisos,
  PermisoPendiente,
  PermisoResumen,
  SolicitudPermisoLocal,
} from "@/types";

const ESPERA_ENVIO_MS = 120000;
const enviosActivos = new Set<string>();

function mismaSesion(usuarioId: number, token: string | null): boolean {
  return usuarioActual() === usuarioId && obtenerToken() === token;
}

type EstadoColaPermisos = {
  items: PermisoPendiente[];
  sincronizando: boolean;
};

export const almacenColaPermisos = crearAlmacen<EstadoColaPermisos>({
  items: [],
  sincronizando: false,
});

type Fila = {
  uuid: string;
  usuario_id: number;
  solicitud: string;
  estado: EstadoEnvioPermiso;
  intentos: number;
  ultimo_error: string | null;
  creado_en: string;
  registro_id: number | null;
  enviado_en: string | null;
};

function aPendiente(fila: Fila): PermisoPendiente {
  return { ...fila, solicitud: JSON.parse(fila.solicitud) as SolicitudPermisoLocal };
}

function usuarioActual(): number | null {
  return almacenSesion.get().usuario?.id ?? null;
}

export async function recargarColaPermisos(): Promise<void> {
  const usuarioId = usuarioActual();
  const token = obtenerToken();
  if (!usuarioId) {
    almacenColaPermisos.set((previo) => ({ ...previo, items: [] }));
    return;
  }

  const db = await obtenerDb();
  const filas = await db.getAllAsync<Fila>(
    "SELECT * FROM permisos_pendientes WHERE usuario_id = ? ORDER BY creado_en DESC",
    usuarioId,
  );
  if (mismaSesion(usuarioId, token)) {
    almacenColaPermisos.set((previo) => ({ ...previo, items: filas.map(aPendiente) }));
  }
}

export async function prepararColaPermisos(): Promise<void> {
  const db = await obtenerDb();
  if (!enCurso) {
    await db.runAsync("UPDATE permisos_pendientes SET estado = 'pendiente' WHERE estado = 'enviando'");
  }
  await recargarColaPermisos();
}

export async function encolarPermiso(uuid: string, solicitud: SolicitudPermisoLocal, solicitanteId = usuarioActual()): Promise<void> {
  const usuarioId = usuarioActual();
  const token = obtenerToken();
  if (!usuarioId || solicitanteId !== usuarioId) throw new Error("La sesión cambió. Abre nuevamente el formulario.");

  const db = await obtenerDb();
  if (!mismaSesion(usuarioId, token)) throw new Error("La sesión cambió. Abre nuevamente el formulario.");
  await db.runAsync(
    `INSERT INTO permisos_pendientes
       (uuid, usuario_id, solicitud, estado, creado_en)
     VALUES (?, ?, ?, 'pendiente', ?)`,
    uuid,
    usuarioId,
    JSON.stringify(solicitud),
    new Date().toISOString(),
  );
  await recargarColaPermisos();
}

async function marcar(
  uuid: string,
  cambios: Partial<Pick<Fila, "estado" | "intentos" | "ultimo_error" | "registro_id" | "enviado_en">>,
): Promise<void> {
  const columnas = Object.keys(cambios);
  if (!columnas.length) return;

  const db = await obtenerDb();
  await db.runAsync(
    `UPDATE permisos_pendientes SET ${columnas.map((columna) => `${columna} = ?`).join(", ")} WHERE uuid = ?`,
    ...Object.values(cambios),
    uuid,
  );
}

function formulario(solicitud: SolicitudPermisoLocal, uuid: string): FormData {
  const datos = new FormData();
  datos.append("client_uuid", uuid);
  datos.append("rut", solicitud.rut);
  datos.append("cargo_id", String(solicitud.cargo_id));
  datos.append("ubicacion_id", String(solicitud.ubicacion_id));
  datos.append("motivo", solicitud.motivo);
  datos.append("jefe_directo_id", String(solicitud.jefe_directo_id));
  datos.append("unidad", solicitud.unidad);
  datos.append("fecha_inicio", solicitud.fecha_inicio);
  if (solicitud.unidad === "dias") {
    datos.append("fecha_fin", solicitud.fecha_fin);
  } else {
    datos.append("hora_inicio", solicitud.hora_inicio);
    datos.append("hora_fin", solicitud.hora_fin);
  }
  datos.append("firma_trabajador", new File(solicitud.firma_uri));
  return datos;
}

async function enviar(item: PermisoPendiente, token: string): Promise<boolean> {
  if (!mismaSesion(item.usuario_id, token)) return false;
  enviosActivos.add(item.uuid);
  try {
    return await enviarActual(item, token);
  } finally {
    enviosActivos.delete(item.uuid);
  }
}

async function enviarActual(item: PermisoPendiente, token: string): Promise<boolean> {
  const db = await obtenerDb();
  if (!mismaSesion(item.usuario_id, token)) return false;
  const tomado = await db.runAsync(
    "UPDATE permisos_pendientes SET estado = 'enviando' WHERE uuid = ? AND usuario_id = ? AND estado = 'pendiente'",
    item.uuid, item.usuario_id,
  );
  // Puede haberse descartado mientras se leía la cola.
  if (!tomado.changes) return true;
  if (!mismaSesion(item.usuario_id, token)) {
    await marcar(item.uuid, { estado: "pendiente" });
    return false;
  }
  if (!existeArchivo(item.solicitud.firma_uri)) {
    await marcar(item.uuid, {
      estado: "error",
      ultimo_error: "No se encontró la firma guardada en el teléfono. Debe crear nuevamente la solicitud.",
    });
    return true;
  }

  await recargarColaPermisos();
  if (!mismaSesion(item.usuario_id, token)) {
    await marcar(item.uuid, { estado: "pendiente" });
    return false;
  }

  try {
    const respuesta = await api<{ permiso: PermisoResumen }>("/permisos", {
      metodo: "POST",
      cuerpo: formulario(item.solicitud, item.uuid),
      espera: ESPERA_ENVIO_MS,
    });
    await marcar(item.uuid, {
      estado: "enviado",
      ultimo_error: null,
      registro_id: respuesta.permiso.id,
      enviado_en: new Date().toISOString(),
    });
    borrarCarpeta(item.uuid);
    return true;
  } catch (error) {
    const fallo = error instanceof ApiError ? error : new ApiError("Error inesperado al enviar el permiso.", 0);

    if (fallo.status === 401 || fallo.reintentable) {
      await marcar(item.uuid, {
        estado: "pendiente",
        intentos: item.intentos + 1,
        ultimo_error: fallo.message,
      });
      return fallo.status !== 401 && !fallo.sinConexion;
    }

    await marcar(item.uuid, {
      estado: "error",
      intentos: item.intentos + 1,
      ultimo_error: fallo.message,
    });
    return true;
  }
}

let enCurso: Promise<void> | null = null;

export function sincronizarPermisos(): Promise<void> {
  enCurso ??= (async () => {
    try {
      const usuarioId = usuarioActual();
      const token = obtenerToken();
      if (!usuarioId || !token) return;
      await recargarColaPermisos();
      if (!mismaSesion(usuarioId, token)) return;
      const pendientes = almacenColaPermisos.get().items
        .filter((item) => item.usuario_id === usuarioId && item.estado === "pendiente")
        .sort((a, b) => a.creado_en.localeCompare(b.creado_en));
      if (!pendientes.length) return;

      almacenColaPermisos.set((previo) => ({ ...previo, sincronizando: true }));
      for (const item of pendientes) {
        if (!mismaSesion(usuarioId, token) || !(await enviar(item, token))) break;
      }
    } finally {
      almacenColaPermisos.set((previo) => ({ ...previo, sincronizando: false }));
      await recargarColaPermisos().catch(() => {});
      enCurso = null;
    }
  })();

  return enCurso;
}

export async function reintentarPermiso(uuid: string): Promise<void> {
  if (enviosActivos.has(uuid)) return;
  const db = await obtenerDb();
  await db.runAsync(
    "UPDATE permisos_pendientes SET estado = 'pendiente', ultimo_error = NULL WHERE uuid = ? AND usuario_id = ? AND estado = 'error'",
    uuid, usuarioActual(),
  );
  await recargarColaPermisos();
  await sincronizarPermisos();
}

export async function descartarPermiso(uuid: string): Promise<void> {
  if (enviosActivos.has(uuid)) throw new Error("Espera a que termine el envío de la solicitud.");
  const db = await obtenerDb();
  const eliminado = await db.runAsync(
    "DELETE FROM permisos_pendientes WHERE uuid = ? AND usuario_id = ? AND estado IN ('pendiente', 'error')",
    uuid, usuarioActual(),
  );
  if (!eliminado.changes) throw new Error("La solicitud está en proceso de envío o ya fue registrada.");
  borrarCarpeta(uuid);
  await recargarColaPermisos();
}

export function useColaPermisos() {
  const { items: guardados, sincronizando } = useAlmacen(almacenColaPermisos);
  const { usuario } = useAlmacen(almacenSesion);
  const items = guardados.filter((item) => item.usuario_id === usuario?.id);
  return {
    items,
    sincronizando,
    porEnviar: items.filter((item) => item.estado !== "enviado"),
  };
}

export async function cargarCatalogoPermisos(usuarioId: number): Promise<{
  catalogo: CatalogoPermisos | null;
  desdeCache: boolean;
  error: string | null;
}> {
  const token = obtenerToken();
  const clave = `permisos:catalogo:${usuarioId}`;
  const guardado = await leerCache<CatalogoPermisos>(clave);

  try {
    if (!mismaSesion(usuarioId, token)) throw new Error("La sesión cambió.");
    const catalogo = await api<CatalogoPermisos>("/permisos/catalogo");
    if (!mismaSesion(usuarioId, token) || catalogo.usuario.id !== usuarioId) throw new Error("La sesión cambió.");
    await guardarCache(clave, catalogo);
    return { catalogo, desdeCache: false, error: null };
  } catch (error) {
    if (mismaSesion(usuarioId, token) && error instanceof ApiError && error.sinConexion && guardado) {
      return { catalogo: guardado.valor, desdeCache: true, error: null };
    }
    return {
      catalogo: null,
      desdeCache: false,
      error: error instanceof ApiError ? error.message : "No se pudo cargar el catálogo de permisos.",
    };
  }
}

export async function cargarListaPermisos(usuarioId: number, pagina = 1): Promise<{
  lista: ListaPermisos | null;
  desdeCache: boolean;
  error: string | null;
}> {
  const token = obtenerToken();
  const clave = `permisos:lista:${usuarioId}:${pagina}`;
  const guardado = await leerCache<ListaPermisos>(clave);

  try {
    if (!mismaSesion(usuarioId, token)) throw new Error("La sesión cambió.");
    const lista = await api<ListaPermisos>("/permisos", {
      consulta: { vista: "propios", por_pagina: 50, page: pagina },
    });
    if (!mismaSesion(usuarioId, token)) throw new Error("La sesión cambió.");
    await guardarCache(clave, lista);
    return { lista, desdeCache: false, error: null };
  } catch (error) {
    if (mismaSesion(usuarioId, token) && error instanceof ApiError && error.sinConexion && guardado) {
      return { lista: guardado.valor, desdeCache: true, error: null };
    }
    return {
      lista: null,
      desdeCache: false,
      error: error instanceof ApiError ? error.message : "No se pudieron cargar los permisos.",
    };
  }
}

export function useColaPermisosPendientesCount(): number {
  return useColaPermisos().items.filter((item) => item.estado === "pendiente").length;
}
