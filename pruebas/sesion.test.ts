/**
 * Qué queda en el teléfono cuando una sesión termina, y a qué servidor apunta la app.
 * Son las dos cosas que importan con la app publicada y personal que rota: que el
 * siguiente conductor no herede los datos del anterior, y que nadie pueda desviar el
 * ingreso a otro servidor.
 */
import { archivos, PDF, reiniciar } from "./archivos-simulados";

jest.mock("expo-file-system", () => require("./archivos-simulados"));
jest.mock("expo-intent-launcher", () => ({
  startActivityAsync: jest.fn(async () => ({})),
}));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  api: jest.fn(),
}));

import { api, definirToken } from "@/lib/api";
import {
    almacenCatalogo,
    cargarCatalogoLocal,
    refrescarCatalogo,
} from "@/lib/catalogo";
import { guardarCache, leerCache, obtenerDb } from "@/lib/db";
import { espacioDescargado } from "@/lib/documentos";
import { borrarDatosDeSesion } from "@/lib/limpieza";
import { almacenSesion, refrescarUsuario } from "@/lib/sesion";
import type { Catalogo, Usuario } from "@/types";
import Storage from "expo-sqlite/kv-store";

import { plantilla, vehiculo } from "./datos";

const apiSimulada = api as jest.MockedFunction<typeof api>;

const catalogo: Catalogo = {
  generado_en: "2026-10-01T10:00:00-03:00",
  sin_acceso: null,
  vehiculos: [vehiculo],
  plantillas: [plantilla],
  catalogos: {
    tipos_incidente: { RAYON: "Rayón" },
    severidades: {
      BAJA: "Baja",
      MEDIA: "Media",
      ALTA: "Alta",
      CRITICA: "Crítica",
    },
    ubicaciones: ["Frontal"],
  },
};

const pendientes = async () => {
  const db = await obtenerDb();

  return db.getAllAsync<{ uuid: string }>(
    "SELECT uuid FROM checklists_pendientes",
  );
};

beforeEach(async () => {
  const db = await obtenerDb();

  await db.runAsync("DELETE FROM cache");
  await db.runAsync("DELETE FROM checklists_pendientes");
  reiniciar();
  apiSimulada.mockReset();
  definirToken(null);
  almacenSesion.set({ usuario: null });
  almacenCatalogo.set({
    catalogo: null,
    actualizadoEn: null,
    iniciando: false,
    actualizando: false,
    error: null,
  });
});

describe("actualización de permisos de la sesión", () => {
  const usuario: Usuario = {
    id: 1,
    nombre: "Usuario",
    email: "usuario@example.com",
    foto_url: null,
    roles: [],
    modulos: ["checklist"],
  };

  test("actualiza y guarda los módulos entregados por /me", async () => {
    definirToken("token-sesion");
    almacenSesion.set({ usuario });
    apiSimulada.mockResolvedValueOnce({
      usuario: { ...usuario, modulos: ["checklist", "camaras"] },
    } as never);
    await refrescarUsuario();
    expect(apiSimulada).toHaveBeenCalledWith("/me");
    expect(almacenSesion.get().usuario?.modulos).toEqual([
      "checklist",
      "camaras",
    ]);
    expect(JSON.parse(Storage.getItemSync("usuario")!).modulos).toEqual([
      "checklist",
      "camaras",
    ]);
  });

  test("una respuesta tardía no restaura al usuario después de cerrar sesión", async () => {
    definirToken("token-sesion");
    almacenSesion.set({ usuario });
    let entregar!: (valor: { usuario: Usuario }) => void;
    apiSimulada.mockReturnValueOnce(
      new Promise((resolver) => {
        entregar = resolver;
      }) as never,
    );
    const actualizacion = refrescarUsuario();
    definirToken(null);
    almacenSesion.set({ usuario: null });
    entregar({ usuario });
    await actualizacion;
    expect(almacenSesion.get().usuario).toBeNull();
  });

  test("sin conexión conserva los permisos existentes", async () => {
    definirToken("token-sesion");
    almacenSesion.set({ usuario });
    apiSimulada.mockRejectedValueOnce(new Error("Sin conexión"));
    await expect(refrescarUsuario()).rejects.toThrow("Sin conexión");
    expect(almacenSesion.get().usuario).toEqual(usuario);
  });
});

describe("al terminar la sesión", () => {
  beforeEach(async () => {
    const db = await obtenerDb();

    // Lo que dejó el conductor 5 en el teléfono.
    await guardarCache("catalogo", catalogo);
    await guardarCache("historial:5:todos", { datos: [{ id: 42 }] });
    await guardarCache("checklist:42", { id: 42 });
    await guardarCache("borrador:5:4", { uuid: "borrador-a-medias" });
    await db.runAsync(
      `INSERT INTO checklists_pendientes (uuid, usuario_id, vehiculo_id, patente, plantilla, carga, resumen, realizado_en)
       VALUES ('sin-enviar', 5, 4, 'ABCD12', 'Inspección pre-uso', '{}', '{}', '2026-10-01T10:00:00.000Z')`,
    );
    archivos.set("/doc/documentos/doc-7-20261001.pdf", PDF);
    archivos.set("/doc/checklists/checklist-42-20261001.pdf", PDF);
    archivos.set("/doc/pendientes/sin-enviar/firma.png", PDF);
    archivos.set("/doc/pendientes/sin-enviar/foto-1.jpg", PDF);
    await cargarCatalogoLocal();
  });

  test("se borran el catálogo, el historial y los PDF descargados", async () => {
    expect(almacenCatalogo.get().catalogo?.vehiculos).toHaveLength(1);
    expect(espacioDescargado().cantidad).toBe(2);

    await borrarDatosDeSesion();

    expect(almacenCatalogo.get().catalogo).toBeNull();
    expect(await leerCache("catalogo")).toBeNull();
    expect(await leerCache("historial:5:todos")).toBeNull();
    expect(await leerCache("checklist:42")).toBeNull();
    expect(espacioDescargado().cantidad).toBe(0);
    expect(archivos.has("/doc/documentos/doc-7-20261001.pdf")).toBe(false);
    expect(archivos.has("/doc/checklists/checklist-42-20261001.pdf")).toBe(
      false,
    );
  });

  test("el siguiente usuario no ve los vehículos del anterior al abrir la app", async () => {
    await borrarDatosDeSesion();
    // Lo que hace la app al ingresar: leer lo guardado en el teléfono.
    await cargarCatalogoLocal();

    expect(almacenCatalogo.get().catalogo).toBeNull();
  });

  test("no se pierde el trabajo sin enviar: checklists en cola, sus fotos y los borradores", async () => {
    await borrarDatosDeSesion();

    expect(await pendientes()).toEqual([{ uuid: "sin-enviar" }]);
    expect(archivos.has("/doc/pendientes/sin-enviar/firma.png")).toBe(true);
    expect(archivos.has("/doc/pendientes/sin-enviar/foto-1.jpg")).toBe(true);
    expect(
      (await leerCache<{ uuid: string }>("borrador:5:4"))?.valor.uuid,
    ).toBe("borrador-a-medias");
  });

  test("una descarga que venía en camino no vuelve a guardar el catálogo del que salió", async () => {
    let entregar!: (c: Catalogo) => void;

    apiSimulada.mockReturnValueOnce(
      new Promise<Catalogo>((resolver) => (entregar = resolver)) as never,
    );

    const descarga = refrescarCatalogo();

    await borrarDatosDeSesion();
    entregar(catalogo);

    expect(await descarga).toBe(false);
    expect(almacenCatalogo.get().catalogo).toBeNull();
    expect(await leerCache("catalogo")).toBeNull();
  });

  test("con la sesión siguiente el catálogo se vuelve a descargar con normalidad", async () => {
    await borrarDatosDeSesion();
    apiSimulada.mockResolvedValueOnce(catalogo as never);

    expect(await refrescarCatalogo()).toBe(true);
    expect(almacenCatalogo.get().catalogo?.vehiculos).toHaveLength(1);
    expect(
      (await leerCache<Catalogo>("catalogo"))?.valor.vehiculos,
    ).toHaveLength(1);
  });
});

describe("servidor al que apunta la app", () => {
  const global_ = globalThis as unknown as { __DEV__: boolean };
  const enDesarrollo = global_.__DEV__;
  const urlOriginal = process.env.EXPO_PUBLIC_API_URL;

  /** Carga src/lib/config.ts como en un build: con ese servidor compilado y ese modo. */
  function configDe(build: {
    servidor: string;
    desarrollo: boolean;
  }): typeof import("@/lib/config") {
    let modulo!: typeof import("@/lib/config");

    process.env.EXPO_PUBLIC_API_URL = build.servidor;
    global_.__DEV__ = build.desarrollo;
    jest.isolateModules(() => {
      modulo = require("@/lib/config");
    });

    return modulo;
  }

  afterEach(() => {
    global_.__DEV__ = enDesarrollo;
    process.env.EXPO_PUBLIC_API_URL = urlOriginal;
  });

  test("en desarrollo se puede apuntar al computador", () => {
    const config = configDe({
      servidor: "https://controlworldms.cl",
      desarrollo: true,
    });

    expect(config.servidorEditable()).toBe(true);
    expect(config.guardarServidor("192.168.100.126:8000")).toBe(
      "https://192.168.100.126:8000",
    );
    expect(config.obtenerServidor()).toBe("https://192.168.100.126:8000");
    config.guardarServidor("");
  });

  test("en la app publicada el servidor es el compilado y no se puede cambiar", () => {
    const config = configDe({
      servidor: "https://controlworldms.cl",
      desarrollo: false,
    });

    expect(config.servidorEditable()).toBe(false);
    expect(config.guardarServidor("https://servidor-falso.com")).toBe(
      "https://controlworldms.cl",
    );
    expect(config.obtenerServidor()).toBe("https://controlworldms.cl");
    expect(config.urlApi("/login")).toBe(
      "https://controlworldms.cl/api/app/v1/login",
    );
  });

  test("la demostración exige desarrollo, un servidor local y activación explícita", () => {
    const anterior = process.env.EXPO_PUBLIC_DEMO_RECURSOS;
    try {
      process.env.EXPO_PUBLIC_DEMO_RECURSOS = "1";
      expect(configDe({ servidor: "http://192.168.1.50:8000", desarrollo: true }).recursosDemoActivos()).toBe(true);
      expect(configDe({ servidor: "https://controlworldms.cl", desarrollo: true }).recursosDemoActivos()).toBe(false);
      expect(configDe({ servidor: "http://192.168.1.50:8000", desarrollo: false }).recursosDemoActivos()).toBe(false);
      process.env.EXPO_PUBLIC_DEMO_RECURSOS = "0";
      expect(configDe({ servidor: "http://192.168.1.50:8000", desarrollo: true }).recursosDemoActivos()).toBe(false);
    } finally {
      if (anterior === undefined) delete process.env.EXPO_PUBLIC_DEMO_RECURSOS;
      else process.env.EXPO_PUBLIC_DEMO_RECURSOS = anterior;
    }
  });

  test("la preferencia del teléfono activa la demostración aunque Metro no haya cargado la variable", () => {
    const anterior = process.env.EXPO_PUBLIC_DEMO_RECURSOS;
    try {
      delete process.env.EXPO_PUBLIC_DEMO_RECURSOS;
      const config = configDe({ servidor: "http://192.168.1.50:8000", desarrollo: true });
      expect(config.estadoDemoRecursos()).toBe("inactiva");
      config.guardarDemoRecursos(true);
      expect(config.recursosDemoActivos()).toBe(true);

      config.guardarServidor("https://controlworldms.cl");
      expect(config.estadoDemoRecursos()).toBe("servidor-externo");
      config.guardarServidor("");
      config.guardarDemoRecursos(false);
      expect(config.recursosDemoActivos()).toBe(false);
    } finally {
      Storage.removeItemSync("demo_recursos");
      if (anterior === undefined) delete process.env.EXPO_PUBLIC_DEMO_RECURSOS;
      else process.env.EXPO_PUBLIC_DEMO_RECURSOS = anterior;
    }
  });

  test("una dirección guardada en desarrollo no sobrevive en la app publicada", () => {
    // Mismo almacenamiento del teléfono: primero corre en desarrollo, después publicada.
    const config = configDe({
      servidor: "https://controlworldms.cl",
      desarrollo: true,
    });

    config.guardarServidor("https://servidor-falso.com");
    expect(config.obtenerServidor()).toBe("https://servidor-falso.com");

    global_.__DEV__ = false;
    expect(config.obtenerServidor()).toBe("https://controlworldms.cl");

    global_.__DEV__ = true;
    config.guardarServidor("");
  });

  test("un build sin servidor compilado deja configurarlo, o no tendría cómo funcionar", () => {
    const config = configDe({ servidor: "", desarrollo: false });

    expect(config.servidorEditable()).toBe(true);
    expect(config.guardarServidor("controlworldms.cl")).toBe(
      "https://controlworldms.cl",
    );
    config.guardarServidor("");
  });
});
