import { api, ApiError, obtenerToken } from "@/lib/api";
import { borrarCarpeta, existeArchivo } from "@/lib/archivos";
import {
  almacenColaPermisos,
  cargarListaPermisos,
  descartarPermiso,
  encolarPermiso,
  prepararColaPermisos,
  recargarColaPermisos,
  sincronizarPermisos,
} from "@/lib/permisos";
import { obtenerDb } from "@/lib/db";
import { almacenSesion } from "@/lib/sesion";
import { diasHabilesIncluidos, fechaHoraPermisos, formatearRut, minutosSolicitados, rutValido, validarSolicitudPermiso } from "@/lib/reglas-permisos";
import type { CatalogoPermisos, PermisoResumen, SolicitudPermisoLocal, Usuario } from "@/types";

jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  api: jest.fn(),
  obtenerToken: jest.fn(() => "token-de-prueba"),
}));

jest.mock("@/lib/archivos", () => ({
  existeArchivo: jest.fn(() => true),
  borrarCarpeta: jest.fn(),
}));

jest.mock("expo-file-system", () => ({
  File: class ArchivoPrueba extends Blob {
    uri: string;
    name: string;
    constructor(uri: string) {
      super(["png"]);
      this.uri = uri;
      this.name = uri.split(/[\\/]/).pop() ?? "firma.png";
    }
  },
}));

jest.mock("@/lib/sesion", () => {
  const { crearAlmacen } = jest.requireActual("@/lib/almacen");
  return { almacenSesion: crearAlmacen({ usuario: null }) };
});

const apiSimulada = api as jest.MockedFunction<typeof api>;
const tokenSimulado = obtenerToken as jest.MockedFunction<typeof obtenerToken>;
const usuario: Usuario = { id: 12, nombre: "Trabajador", email: "trabajador@example.org", foto_url: null, roles: [] };
const catalogo: CatalogoPermisos = {
  generado_en: "2026-12-29T10:00:00-03:00",
  zona_horaria: "America/Santiago",
  usuario: { id: usuario.id, nombre: usuario.nombre },
  cargos: [{ id: 1, nombre: "Técnico" }],
  ubicaciones: [{ id: 2, nombre: "Faena" }],
  jefes: [{ id: 3, nombre: "Jefatura", email: "jefe@example.org" }],
  horarios_oficina: [{ nombre: "Mañana oficina", inicio: "08:30", fin: "13:00" }],
  reglas: {
    motivo_max_caracteres: 250,
    minutos_con_goce: 270,
    fecha_minima_horas: "2026-12-29",
    fecha_minima_dias: "2026-12-30",
    dias_habiles: [1, 2, 3, 4, 5],
    firma_mime: "image/png",
    firma_max_bytes: 749982,
  },
};
const solicitud: SolicitudPermisoLocal = {
  rut: "12.345.678-5",
  cargo_id: 1,
  ubicacion_id: 2,
  motivo: "Trámite personal",
  jefe_directo_id: 3,
  unidad: "horas",
  fecha_inicio: "2027-01-04",
  fecha_fin: "2027-01-04",
  hora_inicio: "08:30",
  hora_fin: "10:00",
  firma_uri: "file:///documentos/pendientes/uuid/firma.png",
};

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date("2026-12-30T15:00:00Z") });
  const db = await obtenerDb();
  await db.runAsync("DELETE FROM permisos_pendientes");
  almacenSesion.set({ usuario });
  apiSimulada.mockReset();
  tokenSimulado.mockReturnValue("token-de-prueba");
  (existeArchivo as jest.Mock).mockReturnValue(true);
  (borrarCarpeta as jest.Mock).mockClear();
  await prepararColaPermisos();
});

afterEach(() => { jest.useRealTimers(); });

test("formatea el RUT durante el ingreso y conserva el dígito K", () => {
  expect(formatearRut("123456785")).toBe("12.345.678-5");
  expect(formatearRut("6.000.000-k")).toBe("6.000.000-K");
  expect(formatearRut("1")).toBe("1");
  expect(formatearRut("")).toBe("");
});

test("un catálogo antiguo no permite días para hoy ni horas de ayer", () => {
  expect(validarSolicitudPermiso({ ...solicitud, unidad: "dias", fecha_inicio: "2026-12-30", fecha_fin: "2026-12-30" }, catalogo))
    .toBe("El permiso por días debe comenzar desde mañana.");
  expect(validarSolicitudPermiso({ ...solicitud, fecha_inicio: "2026-12-29" }, catalogo))
    .toBe("La fecha del permiso no puede estar en el pasado.");
  expect(validarSolicitudPermiso({ ...solicitud, fecha_inicio: "2026-12-30", hora_inicio: "11:59", hora_fin: "13:00" }, catalogo))
    .toBe("La hora de inicio debe ser posterior a la hora actual.");
  expect(validarSolicitudPermiso({ ...solicitud, fecha_inicio: "2026-12-30", hora_inicio: "12:01", hora_fin: "13:00" }, catalogo)).toBeNull();
});

test("el día mínimo usa Santiago incluso cuando UTC ya pasó al día siguiente", () => {
  expect(fechaHoraPermisos("America/Santiago", new Date("2027-01-01T01:00:00Z")))
    .toEqual({ hoy: "2026-12-31", manana: "2027-01-01", hora: "22:00" });
});

test("rechaza fechas inexistentes y horas fuera de rango", () => {
  expect(validarSolicitudPermiso({ ...solicitud, fecha_inicio: "2027-02-30" }, catalogo)).toBe("Selecciona la fecha de inicio.");
  expect(validarSolicitudPermiso({ ...solicitud, hora_fin: "25:00" }, catalogo)).toBe("Selecciona las horas de inicio y término.");
});

test("detiene la cola al cambiar de usuario entre dos solicitudes", async () => {
  await encolarPermiso("cuenta-primera", solicitud);
  await encolarPermiso("cuenta-segunda", solicitud);
  apiSimulada.mockImplementationOnce(async () => {
    almacenSesion.set({ usuario: { ...usuario, id: 99 } });
    return { permiso: { id: 551 } as PermisoResumen };
  });
  await sincronizarPermisos();
  expect(apiSimulada).toHaveBeenCalledTimes(1);
  const db = await obtenerDb();
  const fila = await db.getFirstAsync<{ estado: string; usuario_id: number }>("SELECT estado, usuario_id FROM permisos_pendientes WHERE uuid = ?", "cuenta-segunda");
  expect(fila).toEqual({ estado: "pendiente", usuario_id: usuario.id });
  expect(almacenColaPermisos.get().items).toEqual([]);
});

test("detiene la cola si cambia el token aunque siga siendo el mismo usuario", async () => {
  await encolarPermiso("token-primera", solicitud);
  await encolarPermiso("token-segunda", solicitud);
  apiSimulada.mockImplementationOnce(async () => {
    tokenSimulado.mockReturnValue("otra-sesion");
    return { permiso: { id: 551 } as PermisoResumen };
  });
  await sincronizarPermisos();
  expect(apiSimulada).toHaveBeenCalledTimes(1);
});

test("impide eliminar una solicitud durante el envío y después de registrarla", async () => {
  let terminar!: (valor: { permiso: PermisoResumen }) => void;
  let avisarInicio!: () => void;
  const iniciada = new Promise<void>((resolve) => { avisarInicio = resolve; });
  const respuesta = new Promise<{ permiso: PermisoResumen }>((resolve) => { terminar = resolve; });
  apiSimulada.mockImplementationOnce(() => { avisarInicio(); return respuesta; });
  await encolarPermiso("en-curso", solicitud);
  const envio = sincronizarPermisos();
  await iniciada;
  await expect(descartarPermiso("en-curso")).rejects.toThrow("Espera a que termine el envío");
  expect(borrarCarpeta).not.toHaveBeenCalled();
  terminar({ permiso: { id: 551 } as PermisoResumen });
  await envio;
  await expect(descartarPermiso("en-curso")).rejects.toThrow("ya fue registrada");
});

test("no descarta registros pertenecientes a otra cuenta", async () => {
  await encolarPermiso("ajeno", solicitud);
  almacenSesion.set({ usuario: { ...usuario, id: 99 } });
  await expect(descartarPermiso("ajeno")).rejects.toThrow();
  expect(borrarCarpeta).not.toHaveBeenCalled();
});

test("solicita páginas posteriores y conserva cada página para uso sin conexión", async () => {
  const lista = { data: [{ id: 551 } as PermisoResumen], meta: { pagina: 2, ultima_pagina: 3, total: 120 } };
  apiSimulada.mockResolvedValueOnce(lista);
  expect((await cargarListaPermisos(usuario.id, 2)).lista).toEqual(lista);
  expect(apiSimulada).toHaveBeenCalledWith("/permisos", { consulta: { vista: "propios", por_pagina: 50, page: 2 } });
  apiSimulada.mockRejectedValueOnce(new ApiError("Sin conexión", 0));
  expect(await cargarListaPermisos(usuario.id, 2)).toMatchObject({ lista, desdeCache: true });
});

test("descarta respuestas de historial recibidas después de cambiar de cuenta", async () => {
  apiSimulada.mockImplementationOnce(async () => {
    almacenSesion.set({ usuario: { ...usuario, id: 99 } });
    return { data: [{ id: 551 }], meta: { pagina: 1, ultima_pagina: 1, total: 1 } };
  });
  expect(await cargarListaPermisos(usuario.id)).toMatchObject({ lista: null, desdeCache: false });
  almacenSesion.set({ usuario });
  apiSimulada.mockRejectedValueOnce(new ApiError("Sin conexión", 0));
  expect((await cargarListaPermisos(usuario.id)).lista).toBeNull();
});

test("no guarda un formulario de la cuenta anterior bajo la nueva sesión", async () => {
  almacenSesion.set({ usuario: { ...usuario, id: 99 } });
  await expect(encolarPermiso("formulario-anterior", solicitud, usuario.id)).rejects.toThrow("La sesión cambió");
  const db = await obtenerDb();
  expect(await db.getFirstAsync("SELECT * FROM permisos_pendientes WHERE uuid = ?", "formulario-anterior")).toBeNull();
});

test("valida RUT y cuenta días hábiles inclusivos entre viernes y lunes", () => {
  expect(rutValido("12.345.678-5")).toBe(true);
  expect(rutValido("12.345.678-0")).toBe(false);
  expect(diasHabilesIncluidos("2027-01-08", "2027-01-11")).toBe(2);
  expect(diasHabilesIncluidos("2027-01-09", "2027-01-10")).toBe(0);
});

test("rechaza períodos sin día hábil y horas con término anterior", () => {
  expect(validarSolicitudPermiso({
    ...solicitud,
    unidad: "dias",
    fecha_inicio: "2027-01-09",
    fecha_fin: "2027-01-10",
  }, catalogo)).toBe("Selecciona al menos un día de lunes a viernes.");
  expect(minutosSolicitados("09:00", "08:30")).toBe(-30);
});

test("la solicitud se conserva sin conexión y el reintento guarda el mismo identificador", async () => {
  apiSimulada
    .mockRejectedValueOnce(new ApiError("No se pudo conectar con el servidor.", 0))
    .mockResolvedValueOnce({ permiso: { id: 551 } as PermisoResumen });

  await encolarPermiso("offline-uuid", solicitud);
  await sincronizarPermisos();
  expect(almacenColaPermisos.get().items[0]).toMatchObject({
    uuid: "offline-uuid",
    estado: "pendiente",
    solicitud: { firma_uri: solicitud.firma_uri },
  });

  await recargarColaPermisos();
  await sincronizarPermisos();
  expect(apiSimulada).toHaveBeenCalledTimes(2);
  const cuerpo = apiSimulada.mock.calls[1][1]?.cuerpo as FormData;
  expect(cuerpo.get("client_uuid")).toBe("offline-uuid");
  expect(almacenColaPermisos.get().items[0]).toMatchObject({
    uuid: "offline-uuid",
    estado: "enviado",
    registro_id: 551,
  });
  expect(borrarCarpeta).toHaveBeenCalledWith("offline-uuid");
});

test("un rechazo de validación requiere atención y no se reintenta en automático", async () => {
  apiSimulada.mockRejectedValueOnce(new ApiError("El permiso por días debe comenzar desde mañana.", 422));
  await encolarPermiso("error-uuid", solicitud);
  await sincronizarPermisos();
  await sincronizarPermisos();

  expect(apiSimulada).toHaveBeenCalledTimes(1);
  expect(almacenColaPermisos.get().items[0]).toMatchObject({
    estado: "error",
    ultimo_error: "El permiso por días debe comenzar desde mañana.",
  });
});

test("descartar una solicitud elimina su firma y el registro local", async () => {
  await encolarPermiso("descartar-uuid", solicitud);
  await descartarPermiso("descartar-uuid");
  expect(almacenColaPermisos.get().items).toHaveLength(0);
  expect(borrarCarpeta).toHaveBeenCalledWith("descartar-uuid");
});
