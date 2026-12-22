/**
 * Render de las pantallas y componentes principales, con los módulos nativos simulados.
 * No reemplaza probar en un teléfono, pero detecta errores de ejecución y verifica el
 * comportamiento del formulario de checklist de punta a punta (hasta la cola de envío).
 */
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react-native";
import { router } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import { StatusBar } from "expo-status-bar";
import { Alert, Appearance, AppState, View } from "react-native";

import Camaras from "@/app/(app)/(tabs)/camaras";
import Inicio from "@/app/(app)/(tabs)/index";
import Perfil from "@/app/(app)/(tabs)/perfil";
import CamaraEnVivo from "@/app/(app)/camara/[id]";
import NuevoChecklist from "@/app/(app)/checklist/nuevo/[vehiculoId]";
import Login from "@/app/login";
import {
    LeyendaRespuestas,
    TarjetaItem,
} from "@/components/checklist/tarjeta-item";
import { FilaChecklist, FilaPendiente, FilaVehiculo } from "@/components/filas";
import { Colors } from "@/constants/theme";
import { guardarPreferenciaTema, useTheme } from "@/hooks/use-theme";
import { api } from "@/lib/api";
import { almacenCatalogo } from "@/lib/catalogo";
import { RESPUESTA_VACIA } from "@/lib/checklist";
import { almacenCola } from "@/lib/cola";
import * as config from "@/lib/config";
import { obtenerDb } from "@/lib/db";
import { olvidarEscaneo, registrarEscaneo } from "@/lib/escaneo";
import { almacenRed } from "@/lib/red";
import type {
    Catalogo,
    ChecklistPendiente,
    ChecklistResumen,
    Usuario,
} from "@/types";

import { carga, plantilla, resumen, vehiculo } from "./datos";

const mockIngresar = jest.fn();
let mockUsuario: Usuario | undefined;
let mockEnfocada = true;

jest.mock("@/lib/sesion", () => {
  const { crearAlmacen } = jest.requireActual("@/lib/almacen");
  const usuario = {
    id: 1,
    nombre: "Ellian Soto",
    email: "ellian@worldms.cl",
    foto_url: null,
    roles: [],
  };

  return {
    almacenSesion: crearAlmacen({ usuario }),
    useSesion: () => ({
      usuario: mockUsuario ?? usuario,
      cargando: false,
      ingresar: mockIngresar,
      salir: jest.fn(),
    }),
  };
});

jest.mock("expo-router", () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    navigate: jest.fn(),
    dismissAll: jest.fn(),
  },
  useLocalSearchParams: () => ({ vehiculoId: "4", id: "1" }),
  useIsFocused: () => mockEnfocada,
  useFocusEffect: (efecto: () => void) =>
    jest.requireActual("react").useEffect(efecto, [efecto]),
  Stack: { Screen: () => null },
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("expo-crypto", () => ({ randomUUID: () => "uuid-de-prueba" }));
jest.mock("expo-status-bar", () => ({ StatusBar: jest.fn(() => null) }));
jest.mock("@/components/visor-camara", () => ({
  ...jest.requireActual("@/components/visor-camara"),
}));
jest.mock("react-native-webview", () => ({
  WebView: () =>
    jest
      .requireActual("react")
      .createElement(
        jest.requireActual("react-native").Text,
        null,
        "Visor conectado",
      ),
}));
jest.mock("react-native-view-shot", () => ({
  captureRef: jest.fn(async () => "/tmp/firma.png"),
}));
jest.mock("@/lib/fotos", () => ({
  capturarFoto: jest.fn(async () => "file:///foto.jpg"),
  elegirOrigenFoto: jest.fn(async () => "camara"),
}));
jest.mock("@/lib/archivos", () => ({
  guardarFirma: jest.fn(() => "file:///pendientes/uuid-de-prueba/firma.png"),
  borrarArchivo: jest.fn(),
  borrarCarpeta: jest.fn(),
  existeArchivo: jest.fn(() => true),
}));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  // El servidor no responde: el checklist debe quedar guardado en el teléfono.
  api: jest.fn(async () => {
    throw new (jest.requireActual("@/lib/api").ApiError)("Sin conexión", 0);
  }),
  obtenerToken: () => "token",
}));

const catalogo: Catalogo = {
  generado_en: "2026-10-01T10:00:00-03:00",
  sin_acceso: null,
  vehiculos: [vehiculo],
  plantillas: [plantilla],
  catalogos: {
    tipos_incidente: { RAYON: "Rayón", CHOQUE: "Choque" },
    severidades: {
      BAJA: "Baja",
      MEDIA: "Media",
      ALTA: "Alta",
      CRITICA: "Crítica",
    },
    ubicaciones: ["Frontal", "Trasera"],
  },
};

const alerta = jest.spyOn(Alert, "alert").mockImplementation(() => {});

beforeEach(() => {
  jest.clearAllMocks();
  mockUsuario = undefined;
  mockEnfocada = true;
  almacenRed.set({ enLinea: true });
});

describe("apariencia de la aplicación", () => {
  test.each([
    { titulo: "Control WorldMS", Pantalla: Inicio },
    { titulo: "Cámaras", Pantalla: Camaras },
    { titulo: "Perfil", Pantalla: Perfil },
  ])("$titulo integra el encabezado de marca con contraste y conserva el tema oscuro", async ({ titulo, Pantalla }) => {
    almacenRed.set({ enLinea: false });
    try {
      await act(() => guardarPreferenciaTema("light"));
      const vista = await render(<Pantalla />);
      expect(screen.getByTestId("encabezado-pestana")).toHaveStyle({ backgroundColor: Colors.light.hero });
      expect(screen.getByRole("header", { name: titulo })).toHaveStyle({ color: Colors.light.onPrimary });
      expect(jest.mocked(StatusBar).mock.calls.some(([props]) => props.style === "light")).toBe(true);

      jest.mocked(StatusBar).mockClear();
      mockEnfocada = false;
      await vista.rerender(<Pantalla />);
      expect(StatusBar).not.toHaveBeenCalled();

      mockEnfocada = true;
      await act(() => guardarPreferenciaTema("dark"));
      expect(screen.getByTestId("encabezado-pestana")).toHaveStyle({ backgroundColor: Colors.dark.background });
      expect(screen.getByRole("header", { name: titulo })).toHaveStyle({ color: Colors.dark.text });
    } finally {
      await act(() => guardarPreferenciaTema("auto"));
    }
  });

  test("Perfil cambia el tema global, conserva la elección y permite volver al sistema", async () => {
    function MuestraTema() {
      const tema = useTheme();
      return <View testID="muestra-tema" style={{ backgroundColor: tema.background }} />;
    }

    try {
      const vista = await render(<><Perfil /><MuestraTema /></>);
      expect(screen.getByRole("button", { name: "Sistema", selected: true })).toBeTruthy();

      await fireEvent.press(screen.getByRole("button", { name: "Oscuro" }));
      expect(screen.getByRole("button", { name: "Oscuro", selected: true })).toBeTruthy();
      expect(screen.getByTestId("muestra-tema")).toHaveStyle({ backgroundColor: Colors.dark.background });
      expect(Storage.getItemSync("tema_aplicacion")).toBe("dark");

      await vista.rerender(<MuestraTema />);
      expect(screen.getByTestId("muestra-tema")).toHaveStyle({ backgroundColor: Colors.dark.background });
      await vista.rerender(<><Perfil /><MuestraTema /></>);
      expect(screen.getByRole("button", { name: "Oscuro", selected: true })).toBeTruthy();

      await fireEvent.press(screen.getByRole("button", { name: "Claro" }));
      expect(screen.getByTestId("muestra-tema")).toHaveStyle({ backgroundColor: Colors.light.background });
      expect(Storage.getItemSync("tema_aplicacion")).toBe("light");

      await fireEvent.press(screen.getByRole("button", { name: "Sistema" }));
      const temaSistema = Colors[Appearance.getColorScheme() === "dark" ? "dark" : "light"];
      expect(screen.getByRole("button", { name: "Sistema", selected: true })).toBeTruthy();
      expect(screen.getByTestId("muestra-tema")).toHaveStyle({ backgroundColor: temaSistema.background });
      expect(Storage.getItemSync("tema_aplicacion")).toBe("auto");
    } finally {
      await act(() => guardarPreferenciaTema("auto"));
    }
  });
});

describe("inicio modular y cámaras", () => {
  test("el saludo de Inicio se actualiza según la hora local", async () => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(new Date(2026, 11, 21, 11, 59));
      const pantalla = await render(<Inicio />);
      expect(screen.getByText("Buenos días, Ellian")).toBeTruthy();

      await act(() => jest.advanceTimersByTime(60000));
      expect(screen.getByText("Buenas tardes, Ellian")).toBeTruthy();

      jest.setSystemTime(new Date(2026, 11, 21, 18, 59));
      await act(() => jest.advanceTimersByTime(60000));
      expect(screen.getByText("Buenas noches, Ellian")).toBeTruthy();

      jest.setSystemTime(new Date(2026, 11, 22, 5, 59));
      await act(() => jest.advanceTimersByTime(60000));
      expect(screen.getByText("Buenos días, Ellian")).toBeTruthy();
      await pantalla.unmount();
    } finally {
      jest.useRealTimers();
    }
  });

  test("Monitoreo MP aparece solo para cuentas autorizadas y abre la ruta del módulo", async () => {
    mockUsuario = { id: 1, nombre: "Usuario", email: "usuario@example.com", foto_url: null, roles: [], modulos: ["monitoreo_mp"] };
    await render(<Inicio />);
    await fireEvent.press(screen.getByRole("button", { name: "Abrir Monitoreo MP" }));
    expect(router.push).toHaveBeenCalledWith("/monitoreo-mp");
    expect(screen.queryByRole("button", { name: "Abrir Checklist" })).toBeNull();
  });

  test("Monitoreo MP no aparece cuando falta el permiso", async () => {
    mockUsuario = { id: 1, nombre: "Usuario", email: "usuario@example.com", foto_url: null, roles: [], modulos: ["checklist"] };
    await render(<Inicio />);
    expect(screen.queryByRole("button", { name: "Abrir Monitoreo MP" })).toBeNull();
  });

  test("el inicio de una cuenta de cámaras no muestra accesos vehiculares", async () => {
    mockUsuario = {
      id: 1,
      nombre: "Usuario",
      email: "usuario@example.com",
      foto_url: null,
      roles: [],
      modulos: ["camaras"],
    };
    await render(<Inicio />);
    expect(screen.getByRole("button", { name: "Abrir Cámaras" })).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Abrir Checklist" }),
    ).toBeNull();
  });

  test("la lista muestra grupos, filtra cámaras y abre el visor por id", async () => {
    jest.mocked(api).mockResolvedValueOnce({
      grupos: [
        {
          id: 1,
          nombre: "Norte",
          descripcion: null,
          camaras: [
            { id: 1, nombre: "Acceso", ubicacion: "Portería", tipo: "imou" },
            { id: 2, nombre: "Patio", ubicacion: null, tipo: "ip_direct" },
          ],
        },
      ],
    });
    await render(<Camaras />);
    expect(await screen.findByText("Norte")).toBeTruthy();
    await fireEvent.changeText(
      screen.getByLabelText("Buscar cámaras o grupos"),
      "Portería",
    );
    expect(screen.queryByText("Patio")).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", { name: "Ver cámara Acceso" }),
    );
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/camara/[id]",
      params: { id: 1 },
    });
  });

  test("sin conexión no consulta cámaras al servidor", async () => {
    almacenRed.set({ enLinea: false });
    await render(<Camaras />);
    expect(
      screen.getByText("Las cámaras en vivo requieren conexión a internet."),
    ).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  test("un rechazo del servidor deja la lista vacía y permite reintentar", async () => {
    await render(<Camaras />);
    expect(await screen.findByText("Sin conexión")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Ver cámara Acceso" }),
    ).toBeNull();
  });

  test("la transmisión se solicita con sesión y el visor se desmonta al perder foco", async () => {
    const estadoAnterior = AppState.currentState;
    AppState.currentState = "active";
    jest
      .mocked(api)
      .mockResolvedValueOnce({
        nombre: "Acceso",
        transmision: {
          tipo: "webrtc",
          url: "https://video.example.com/acceso/",
        },
      });
    try {
      const vista = await render(<CamaraEnVivo />);
      expect(await screen.findByText("Visor conectado")).toBeTruthy();
      expect(api).toHaveBeenCalledWith("/camaras/1/transmision", {
        metodo: "POST",
      });
      mockEnfocada = false;
      await vista.rerender(<CamaraEnVivo />);
      expect(screen.queryByText("Visor conectado")).toBeNull();
    } finally {
      AppState.currentState = estadoAnterior;
    }
  });

  test("la cámara de demostración usa la imagen local de un grupo autorizado", async () => {
    const estadoAnterior = AppState.currentState;
    const demo = jest.spyOn(config, "recursosDemoActivos").mockReturnValue(true);
    AppState.currentState = "active";
    jest.mocked(api).mockResolvedValueOnce({
      grupos: [{ camaras: [{ id: 1, nombre: "Acceso" }] }],
    });
    try {
      await render(<CamaraEnVivo />);
      expect(await screen.findByLabelText("Vista de un patio industrial")).toBeTruthy();
      expect(screen.queryByText(/demostración|de muestra/i)).toBeNull();
      expect(api).toHaveBeenCalledTimes(1);
      expect(api).toHaveBeenCalledWith("/camaras/grupos");
      expect(screen.queryByText("Visor conectado")).toBeNull();
    } finally {
      demo.mockRestore();
      AppState.currentState = estadoAnterior;
    }
  });
});

describe("ingreso", () => {
  test("envía el correo y la clave, y muestra el error del servidor", async () => {
    mockIngresar.mockResolvedValueOnce({
      ok: false,
      requiere2fa: false,
      mensaje: "Las credenciales no coinciden con nuestros registros.",
    });
    await render(<Login />);

    await fireEvent.changeText(
      screen.getByLabelText("Correo"),
      "Ellian@WorldMS.cl",
    );
    await fireEvent.changeText(screen.getByLabelText("Contraseña"), "secreta");
    await fireEvent.press(screen.getByRole("button", { name: "Ingresar" }));

    await waitFor(() =>
      expect(mockIngresar).toHaveBeenCalledWith(
        "Ellian@WorldMS.cl",
        "secreta",
        undefined,
      ),
    );
    expect(
      await screen.findByText(
        "Las credenciales no coinciden con nuestros registros.",
      ),
    ).toBeTruthy();
  });

  test("pide el código cuando la cuenta tiene verificación en dos pasos", async () => {
    mockIngresar
      .mockResolvedValueOnce({ ok: false, requiere2fa: true, mensaje: "" })
      .mockResolvedValueOnce({ ok: true });
    await render(<Login />);

    await fireEvent.changeText(
      screen.getByLabelText("Correo"),
      "ellian@worldms.cl",
    );
    await fireEvent.changeText(screen.getByLabelText("Contraseña"), "secreta");
    await fireEvent.press(screen.getByRole("button", { name: "Ingresar" }));

    await fireEvent.changeText(
      await screen.findByLabelText("Código de verificación"),
      "123456",
    );
    await fireEvent.press(screen.getByRole("button", { name: "Verificar" }));

    await waitFor(() =>
      expect(mockIngresar).toHaveBeenLastCalledWith(
        "ellian@worldms.cl",
        "secreta",
        "123456",
      ),
    );
  });

  test("no llama al servidor si faltan datos", async () => {
    await render(<Login />);

    await fireEvent.press(screen.getByRole("button", { name: "Ingresar" }));

    expect(
      await screen.findByText("Ingrese su correo y contraseña."),
    ).toBeTruthy();
    expect(mockIngresar).not.toHaveBeenCalled();
  });

  test("en desarrollo ofrece cambiar el servidor; en la app publicada no", async () => {
    const editable = jest.spyOn(config, "servidorEditable");

    editable.mockReturnValue(true);
    const desarrollo = await render(<Login />);
    expect(screen.getByLabelText("Configurar servidor")).toBeTruthy();
    await desarrollo.unmount();

    editable.mockReturnValue(false);
    await render(<Login />);
    expect(screen.queryByLabelText("Configurar servidor")).toBeNull();
    expect(screen.getByRole("button", { name: "Ingresar" })).toBeTruthy();

    editable.mockRestore();
  });
});

describe("ítem del checklist", () => {
  const base = {
    numero: 1,
    respuesta: RESPUESTA_VACIA,
    documento: null,
    falta: false,
    procesandoFoto: false,
    onResponder: jest.fn(),
    onObservacion: jest.fn(),
    onFoto: jest.fn(),
  };

  test("un ítem sí/no ofrece Cumple, No cumple y No aplica", async () => {
    await render(<TarjetaItem {...base} item={plantilla.items[0]} />);

    await fireEvent.press(screen.getByRole("radio", { name: "Cumple" }));
    await fireEvent.press(screen.getByRole("radio", { name: "No cumple" }));
    await fireEvent.press(screen.getByRole("radio", { name: "No aplica" }));

    expect(base.onResponder.mock.calls).toEqual([
      [1, "cumple"],
      [1, "no_cumple"],
      [1, "no_aplica"],
    ]);
  });

  test("tocar la opción ya elegida la deja sin responder", async () => {
    await render(
      <TarjetaItem
        {...base}
        item={plantilla.items[0]}
        respuesta={{ ...RESPUESTA_VACIA, respuesta: "cumple" }}
      />,
    );

    await fireEvent.press(screen.getByRole("radio", { name: "Cumple" }));

    expect(base.onResponder).toHaveBeenCalledWith(1, null);
  });

  test("un ítem de foto pide la foto", async () => {
    await render(<TarjetaItem {...base} item={plantilla.items[3]} />);

    await fireEvent.press(screen.getByRole("button", { name: "Tomar foto" }));

    expect(base.onFoto).toHaveBeenCalledWith(plantilla.items[3]);
  });

  test("un ítem documental muestra la vigencia y no se marca a mano", async () => {
    await render(
      <TarjetaItem
        {...base}
        item={plantilla.items[5]}
        documento={vehiculo.documentos[0]}
      />,
    );

    expect(screen.getByText("Vigente")).toBeTruthy();
    expect(screen.queryByRole("radio", { name: "Cumple" })).toBeNull();
  });

  test("señala el ítem que falta responder", async () => {
    await render(<TarjetaItem {...base} item={plantilla.items[0]} falta />);

    expect(screen.getByText("Falta responder este ítem")).toBeTruthy();
  });

  test("la leyenda explica las tres respuestas", async () => {
    await render(<LeyendaRespuestas />);

    expect(screen.getByText("Cómo responder")).toBeTruthy();
    expect(screen.getByText("Está en buen estado y funciona.")).toBeTruthy();
    expect(
      screen.getByText(
        "Tiene una falla, daño o falta. Agregue una observación.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "No aplica: este vehículo no lo tiene o no corresponde revisarlo.",
      ),
    ).toBeTruthy();
  });
});

describe("filas de listas", () => {
  test("vehículo: patente, descripción y estado documental", async () => {
    const alAbrir = jest.fn();

    await render(<FilaVehiculo vehiculo={vehiculo} onPress={alAbrir} />);

    expect(screen.getByText("ABCD12")).toBeTruthy();
    expect(screen.getByText("Toyota Hilux 2022")).toBeTruthy();
    expect(screen.getByText("1 vencido")).toBeTruthy();

    await fireEvent.press(screen.getByText("ABCD12"));
    expect(alAbrir).toHaveBeenCalled();
  });

  test("checklist enviado y checklist por enviar", async () => {
    const registro: ChecklistResumen = {
      id: 9,
      client_uuid: null,
      vehiculo: { id: 4, patente: "ABCD12", marca: "Toyota", modelo: "Hilux" },
      plantilla: "Inspección pre-uso",
      estado: "PENDIENTE",
      firma_pendiente: true,
      fecha: "2026-09-30T07:30:00-03:00",
      actualizado_en: "2026-09-30T07:35:00-03:00",
      kilometraje: 132500,
      total_items: 8,
      no_aplica: 2,
      cumplen: 3,
      no_cumplen: 3,
      porcentaje: 50,
      incidentes: 1,
    };
    const pendiente: ChecklistPendiente = {
      uuid: "a",
      usuario_id: 1,
      vehiculo_id: 4,
      patente: "WXYZ99",
      vehiculo_desc: "Toyota Hilux",
      plantilla: "Inspección pre-uso",
      carga: carga("a"),
      resumen,
      estado: "pendiente",
      intentos: 0,
      ultimo_error: null,
      realizado_en: "2026-10-01T10:00:00.000Z",
      registro_id: null,
      url_firma_supervisor: null,
      enviado_en: null,
    };

    await render(
      <>
        <FilaChecklist registro={registro} onPress={jest.fn()} />
        <FilaPendiente item={pendiente} onPress={jest.fn()} />
      </>,
    );

    expect(screen.getByText("Firma pendiente")).toBeTruthy();
    expect(screen.getByText("50%")).toBeTruthy();
    expect(screen.getByText("Por enviar")).toBeTruthy();
    expect(screen.getByText("WXYZ99")).toBeTruthy();
  });
});

describe("formulario de checklist", () => {
  beforeEach(async () => {
    const db = await obtenerDb();

    await db.runAsync("DELETE FROM checklists_pendientes");
    await db.runAsync("DELETE FROM cache");
    almacenCatalogo.set({
      catalogo,
      actualizadoEn: Date.now(),
      iniciando: false,
      actualizando: false,
      error: null,
    });
    almacenCola.set({ items: [], sincronizando: false });
    // El checklist solo se habilita tras leer el adhesivo del vehículo.
    registrarEscaneo(vehiculo);
  });

  test("muestra el vehículo, la plantilla y los ítems, dibujando solo los visibles", async () => {
    await render(<NuevoChecklist />);

    expect(await screen.findByText("Inspección pre-uso")).toBeTruthy();
    expect(screen.getByText("ABCD12")).toBeTruthy();
    expect(screen.getByText("Cómo responder")).toBeTruthy();
    expect(screen.getByText("Luces")).toBeTruthy();
    // Los 3 ítems documentales ya cuentan como resueltos.
    expect(screen.getByText("3 de 8 ítems")).toBeTruthy();
    // La lista arranca con pocos ítems dibujados (initialNumToRender) y agrega el resto al
    // desplazarse: es lo que mantiene fluida la pantalla en equipos de gama baja.
    expect(screen.queryByText("Revisión técnica")).toBeNull();
  });

  test("deja llenar el checklist de un vehículo que no está en su lista, tras escanearlo", async () => {
    // Es de otro proyecto: no viene en el catálogo descargado y solo existe mientras dure
    // el escaneo. Las plantillas sí están, porque no dependen del proyecto.
    almacenCatalogo.set({
      catalogo: {
        ...catalogo,
        vehiculos: [],
        sin_acceso: "Su usuario todavía no tiene proyectos asignados.",
      },
      actualizadoEn: Date.now(),
      iniciando: false,
      actualizando: false,
      error: null,
    });
    registrarEscaneo(vehiculo);

    await render(<NuevoChecklist />);

    expect(await screen.findByText("Inspección pre-uso")).toBeTruthy();
    expect(screen.getByText("ABCD12")).toBeTruthy();
    expect(screen.getByText("Vehículo de otro proyecto")).toBeTruthy();
    expect(screen.getByLabelText("Kilometraje actual")).toBeTruthy();
  });

  test("sin haber escaneado el QR del vehículo no deja llenar el checklist", async () => {
    olvidarEscaneo();

    await render(<NuevoChecklist />);

    expect(await screen.findByText("Escanee el código QR")).toBeTruthy();
    expect(screen.queryByLabelText("Kilometraje actual")).toBeNull();
  });

  test("no deja firmar sin kilometraje ni con ítems sin responder", async () => {
    await render(<NuevoChecklist />);
    await screen.findByText("Luces");

    await fireEvent.press(
      screen.getByRole("button", { name: "Firmar y enviar" }),
    );
    expect(alerta).toHaveBeenLastCalledWith(
      "Falta el kilometraje",
      "El kilometraje actual es obligatorio.",
    );

    await fireEvent.changeText(
      screen.getByLabelText("Kilometraje actual"),
      "132500",
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Firmar y enviar" }),
    );
    expect(alerta).toHaveBeenLastCalledWith(
      "Checklist incompleto",
      "Faltan 5 ítems por responder.",
    );
    expect(screen.getAllByText("Falta responder este ítem")).toHaveLength(5);
  });

  test("avisa cuando el kilometraje es menor que el último registrado", async () => {
    await render(<NuevoChecklist />);
    await screen.findByText("Luces");

    await fireEvent.changeText(
      screen.getByLabelText("Kilometraje actual"),
      "1000",
    );

    expect(
      await screen.findByText(/menor que el último kilometraje registrado/),
    ).toBeTruthy();
  });

  test("checklist completo: se firma, queda en la cola del teléfono y se muestra el resultado", async () => {
    await render(<NuevoChecklist />);
    await screen.findByText("Luces");

    await fireEvent.changeText(
      screen.getByLabelText("Kilometraje actual"),
      "132500",
    );

    const cumple = screen.getAllByRole("radio", { name: "Cumple" });
    await fireEvent.press(cumple[0]); // Luces
    await fireEvent.press(
      screen.getAllByRole("radio", { name: "No cumple" })[1],
    ); // Frenos
    await fireEvent.press(cumple[2]); // Extintor

    await fireEvent.press(
      screen.getAllByRole("button", { name: "Tomar foto" })[0],
    ); // Foto frontal
    await screen.findByText("Foto lista · Repetir");
    await fireEvent.press(
      screen.getAllByRole("radio", { name: "No aplica" })[4],
    ); // Foto trasera

    expect(await screen.findByText("8 de 8 ítems")).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", { name: "Firmar y enviar" }),
    );
    const lienzo = await screen.findByLabelText(
      "Recuadro para firmar con el dedo",
    );

    // Sin firma no se puede confirmar.
    await fireEvent.press(
      screen.getByRole("button", { name: "Confirmar y enviar" }),
    );
    expect(
      await screen.findByText("Firme dentro del recuadro para continuar."),
    ).toBeTruthy();

    // Un trazo con el dedo.
    // Cada evento lleva una marca de tiempo distinta: PanResponder descarta los movimientos repetidos.
    let reloj = Date.now();
    const toque = (x: number, y: number) => {
      const ahora = (reloj += 16);
      const punto = {
        touchActive: true,
        startPageX: 10,
        startPageY: 10,
        startTimeStamp: ahora,
        currentPageX: x,
        currentPageY: y,
        currentTimeStamp: ahora,
        previousPageX: x,
        previousPageY: y,
        previousTimeStamp: ahora,
      };

      return {
        nativeEvent: {
          locationX: x,
          locationY: y,
          pageX: x,
          pageY: y,
          identifier: 0,
          timestamp: ahora,
          touches: [],
          changedTouches: [],
        },
        touchHistory: {
          touchBank: [punto],
          numberActiveTouches: 1,
          indexOfSingleActiveTouch: 0,
          mostRecentTimeStamp: ahora,
        },
      };
    };
    await fireEvent(lienzo, "responderGrant", toque(10, 10));
    for (let i = 1; i <= 15; i++)
      await fireEvent(lienzo, "responderMove", toque(10 + i * 5, 10 + i * 3));
    await fireEvent(lienzo, "responderRelease", toque(90, 60));

    await fireEvent.press(
      screen.getByRole("button", { name: "Confirmar y enviar" }),
    );

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(
        "/checklist/resultado/uuid-de-prueba",
      ),
    );

    const db = await obtenerDb();
    const fila = await db.getFirstAsync<{
      estado: string;
      carga: string;
      resumen: string;
      patente: string;
    }>(
      "SELECT estado, carga, resumen, patente FROM checklists_pendientes WHERE uuid = ?",
      "uuid-de-prueba",
    );
    const guardada = JSON.parse(fila!.carga);

    expect(fila!.patente).toBe("ABCD12");
    expect(guardada).toMatchObject({
      vehiculo_id: 4,
      checklist_base_id: 7,
      kilometraje: 132500,
      firma: "file:///pendientes/uuid-de-prueba/firma.png",
    });
    expect(guardada.detalles).toHaveLength(8);
    expect(guardada.detalles.map((d: { cumple: boolean }) => d.cumple)).toEqual(
      [true, false, true, true, false, true, false, false],
    );
    expect(guardada.detalles[4].no_aplica).toBe(true);
    expect(guardada.fotos).toEqual([{ item_id: 4, uri: "file:///foto.jpg" }]);
    // Aplican 7: cumplen Luces, Extintor, Foto frontal y Permiso = 4 → 57 %.
    expect(JSON.parse(fila!.resumen)).toMatchObject({
      total: 8,
      cumplen: 4,
      no_cumplen: 3,
      no_aplica: 1,
      porcentaje: 57,
    });

    // El servidor no respondió: sigue en el teléfono, a la espera de conexión.
    await waitFor(async () => {
      const actual = await db.getFirstAsync<{
        estado: string;
        intentos: number;
      }>(
        "SELECT estado, intentos FROM checklists_pendientes WHERE uuid = ?",
        "uuid-de-prueba",
      );

      expect(actual).toMatchObject({ estado: "pendiente", intentos: 1 });
    });
  });

  test("retoma el borrador guardado al volver a entrar", async () => {
    const primera = await render(<NuevoChecklist />);
    await screen.findByText("Luces");

    await fireEvent.changeText(
      screen.getByLabelText("Kilometraje actual"),
      "132777",
    );
    await fireEvent.press(screen.getAllByRole("radio", { name: "Cumple" })[0]);

    // El guardado automático espera medio segundo sin cambios.
    const db = await obtenerDb();
    await waitFor(
      async () => {
        const fila = await db.getFirstAsync<{ valor: string }>(
          "SELECT valor FROM cache WHERE clave = 'borrador:1:4'",
        );

        expect(JSON.parse(fila!.valor).kilometraje).toBe("132777");
      },
      { timeout: 3000 },
    );
    await primera.unmount();

    alerta.mockImplementationOnce((_titulo, _mensaje, botones) => {
      botones?.find((b) => b.text === "Continuar")?.onPress?.();
    });
    await render(<NuevoChecklist />);

    expect(alerta).toHaveBeenCalledWith(
      "Checklist sin terminar",
      expect.any(String),
      expect.any(Array),
      expect.any(Object),
    );
    expect(
      (await screen.findByLabelText("Kilometraje actual")).props.value,
    ).toBe("132777");
    expect(screen.getByText("4 de 8 ítems")).toBeTruthy();
  });
});
