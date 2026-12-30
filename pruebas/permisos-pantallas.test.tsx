import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Platform } from "react-native";

import Permisos from "@/app/(app)/permisos/index";
import { SolicitudPermiso } from "@/components/permisos/solicitud";
import { cargarCatalogoPermisos, cargarListaPermisos } from "@/lib/permisos";
import type { CatalogoPermisos, ListaPermisos, PermisoPendiente, PermisoResumen } from "@/types";

const mockUsuario = { id: 12, nombre: "Trabajador" };
let mockItems: PermisoPendiente[] = [];

jest.mock("@expo/ui/community/datetime-picker", () => ({ DateTimePicker: jest.fn(() => null) }));
jest.mock("@/components/permisos/firma", () => ({ FirmaPermiso: () => null }));
jest.mock("@/lib/archivos", () => ({ guardarFirma: jest.fn(), borrarCarpeta: jest.fn() }));
jest.mock("@/lib/red", () => ({ useEnLinea: () => true }));
jest.mock("@/lib/sesion", () => ({
  useSesion: () => ({ usuario: mockUsuario }),
  almacenSesion: { get: () => ({ usuario: mockUsuario }) },
}));
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useFocusEffect: (efecto: () => void) => jest.requireActual("react").useEffect(efecto, [efecto]),
}));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock("@/lib/permisos", () => ({
  cargarCatalogoPermisos: jest.fn(),
  cargarListaPermisos: jest.fn(),
  encolarPermiso: jest.fn(),
  sincronizarPermisos: jest.fn(),
  descartarPermiso: jest.fn(),
  recargarColaPermisos: jest.fn(async () => {}),
  useColaPermisos: () => ({ items: mockItems, sincronizando: false }),
}));

const catalogo: CatalogoPermisos = {
  generado_en: "2026-12-29T10:00:00-03:00", zona_horaria: "America/Santiago", usuario: mockUsuario,
  cargos: [{ id: 1, nombre: "Técnico" }], ubicaciones: [{ id: 2, nombre: "Faena" }],
  jefes: [{ id: 3, nombre: "Jefatura", email: "jefe@example.org" }], horarios_oficina: [],
  reglas: { motivo_max_caracteres: 250, minutos_con_goce: 270, fecha_minima_horas: "2026-12-29", fecha_minima_dias: "2026-12-30", dias_habiles: [1, 2, 3, 4, 5], firma_mime: "image/png", firma_max_bytes: 749982 },
};
const permiso = { id: 551, estado: "pendiente", unidad: "horas", fecha_inicio: "2027-01-04T08:30:00-03:00", con_goce: true, motivo: "Trámite personal" } as PermisoResumen;
const listaVacia: ListaPermisos = { data: [], meta: { pagina: 1, ultima_pagina: 1, total: 0 } };

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-30T15:00:00Z") });
  jest.clearAllMocks();
  mockItems = [];
  (cargarCatalogoPermisos as jest.Mock).mockResolvedValue({ catalogo, desdeCache: false, error: null });
  (cargarListaPermisos as jest.Mock).mockResolvedValue({ lista: listaVacia, desdeCache: false, error: null });
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

test("formatea el RUT y usa el diálogo de Expo UI con el día mínimo actualizado", async () => {
  jest.replaceProperty(Platform, "OS", "android");
  await render(<SolicitudPermiso />);
  await waitFor(() => expect(screen.getByLabelText("RUT")).toBeTruthy());
  await fireEvent.changeText(screen.getByLabelText("RUT"), "123456785");
  expect(screen.getByLabelText("RUT").props.value).toBe("12.345.678-5");
  await fireEvent.press(screen.getByText("Por días"));
  await fireEvent.press(screen.getByLabelText("Desde: Seleccionar fecha"));
  const picker = (DateTimePicker as jest.Mock).mock.calls.at(-1)![0];
  expect(picker.presentation).toBe("dialog");
  expect(picker.minimumDate.getDate()).toBe(31);
  await act(() => picker.onValueChange({}, new Date(2026, 11, 31, 12)));
  expect(screen.getByLabelText("Desde: 31/12/2026")).toBeTruthy();
});

test("permite cerrar el selector de jefatura tocando fuera", async () => {
  await render(<SolicitudPermiso />);
  await waitFor(() => expect(screen.getByLabelText("Jefe directo: Seleccionar")).toBeTruthy());
  await fireEvent.press(screen.getByLabelText("Jefe directo: Seleccionar"));
  expect(screen.getByText("Jefatura")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Cerrar selector"));
  expect(screen.queryByText("Jefatura")).toBeNull();
});

test("carga páginas posteriores sin perder los registros anteriores", async () => {
  (cargarListaPermisos as jest.Mock)
    .mockResolvedValueOnce({ lista: { data: [permiso], meta: { pagina: 1, ultima_pagina: 2, total: 51 } }, desdeCache: false, error: null })
    .mockResolvedValueOnce({ lista: { data: [{ ...permiso, id: 552 }], meta: { pagina: 2, ultima_pagina: 2, total: 51 } }, desdeCache: false, error: null });
  await render(<Permisos />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Cargar más solicitudes" })).toBeTruthy());
  await fireEvent.press(screen.getByRole("button", { name: "Cargar más solicitudes" }));
  await waitFor(() => expect(screen.getByLabelText("Ver permiso 552, Pendiente")).toBeTruthy());
  expect(screen.getByLabelText("Ver permiso 551, Pendiente")).toBeTruthy();
  expect(cargarListaPermisos).toHaveBeenLastCalledWith(12, 2);
});

test("una solicitud enviada sigue visible mientras se actualiza el historial", async () => {
  mockItems = [{ uuid: "enviada", usuario_id: 12, estado: "enviado", registro_id: 551, creado_en: "2026-12-30T15:00:00Z", solicitud: { unidad: "horas", fecha_inicio: "2027-01-04" } } as PermisoPendiente];
  await render(<Permisos />);
  await waitFor(() => expect(cargarListaPermisos).toHaveBeenCalled());
  expect(screen.getByText("Registrado")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Ver solicitud registrada" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Eliminar solicitud" })).toBeNull();
});

test("deshabilita la eliminación de una solicitud que se está enviando", async () => {
  mockItems = [{ uuid: "enviando", usuario_id: 12, estado: "enviando", creado_en: "2026-12-30T15:00:00Z", solicitud: { unidad: "horas", fecha_inicio: "2027-01-04" } } as PermisoPendiente];
  await render(<Permisos />);
  expect(screen.getByRole("button", { name: "Eliminar solicitud" })).toBeDisabled();
});
