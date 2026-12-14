import { filtrarGruposCamaras, htmlImou, urlWebCamara } from "@/lib/camaras";
import {
    armarCarga,
    calcularResumen,
    errorKilometraje,
    estaRespondido,
    RESPUESTA_VACIA,
    tieneAvance,
} from "@/lib/checklist";
import {
    diasEntre,
    fechaCorta,
    haceCuanto,
    iniciales,
    km,
    primerNombre,
} from "@/lib/formato";
import { puedeAccederModulo } from "@/lib/modulos";
import {
    estadoDocumental,
    estadoDocumento,
    etiquetaRegistro,
    filtrarVehiculos,
    idDesdeQr,
} from "@/lib/vehiculos";
import type { GrupoCamaras, Usuario } from "@/types";

import {
    borradorCompleto,
    borradorVacio,
    dia,
    documento,
    HOY,
    plantilla,
    vehiculo,
} from "./datos";

describe("acceso a módulos", () => {
  const usuario: Usuario = {
    id: 1,
    nombre: "Usuario",
    email: "usuario@example.com",
    foto_url: null,
    roles: [],
  };

  test("sin sesión no hay acceso", () => {
    expect(puedeAccederModulo(null, "checklist")).toBe(false);
    expect(puedeAccederModulo(null, "camaras")).toBe(false);
  });

  test("las sesiones antiguas conservan checklist pero no habilitan cámaras", () => {
    expect(puedeAccederModulo(usuario, "checklist")).toBe(true);
    expect(puedeAccederModulo(usuario, "camaras")).toBe(false);
  });

  test("respeta módulos explícitos, incluso sin ninguno", () => {
    expect(puedeAccederModulo({ ...usuario, modulos: [] }, "checklist")).toBe(
      false,
    );
    expect(
      puedeAccederModulo({ ...usuario, modulos: ["camaras"] }, "camaras"),
    ).toBe(true);
    expect(
      puedeAccederModulo({ ...usuario, modulos: ["camaras"] }, "checklist"),
    ).toBe(false);
    expect(
      puedeAccederModulo(
        { ...usuario, modulos: ["checklist", "camaras"] },
        "checklist",
      ),
    ).toBe(true);
  });
});

describe("cámaras por grupos y reproducción web", () => {
  const grupos: GrupoCamaras[] = [
    {
      id: 1,
      nombre: "Faena Norte",
      descripcion: null,
      camaras: [
        { id: 1, nombre: "Acceso", ubicacion: "Portería", tipo: "imou" },
        { id: 2, nombre: "Patio", ubicacion: null, tipo: "ip_direct" },
      ],
    },
  ];

  test("buscar el grupo conserva sus cámaras y buscar una ubicación filtra sin modificar el original", () => {
    expect(filtrarGruposCamaras(grupos, " NORTE ")[0].camaras).toHaveLength(2);
    expect(
      filtrarGruposCamaras(grupos, "portería")[0].camaras.map(
        (camara) => camara.id,
      ),
    ).toEqual([1]);
    expect(filtrarGruposCamaras(grupos, "inexistente")).toEqual([]);
    expect(grupos[0].camaras).toHaveLength(2);
  });

  test.each([
    "javascript:alert(1)",
    "rtsp://servidor/camara",
    "https://usuario:clave@servidor/camara",
  ])("rechaza direcciones no web o con contraseñas: %s", (url) => {
    expect(() => urlWebCamara(url)).toThrow();
  });

  test("el visor Imou usa el SDK existente y escapa datos dentro del script", () => {
    const html = htmlImou(
      {
        tipo: "imou",
        sdk_base_url: "https://servidor/vendor/imou/",
        device_id: "</script><script>alert(1)",
        canal: "0",
        kit_token: "token-limitado",
      },
      "white",
      "black",
    );
    expect(html).not.toContain("</script><script>alert(1)");
    expect(html).toContain("\\u003c/script>");
    expect(html).toContain("new imouPlayer");
    expect(html).toContain("streamId:1");
    expect(html).toContain("pagehide");
  });
});

describe("estado de un documento (misma regla que DocumentoVehiculo::calculateEstado del backend)", () => {
  test.each([
    ["sin fecha de término", documento(1, 1, null), "activo"],
    ["vence en 31 días con alerta de 30", documento(1, 1, dia(31)), "activo"],
    ["vence en 30 días", documento(1, 1, dia(30)), "por_vencer"],
    ["vence hoy", documento(1, 1, dia(0)), "por_vencer"],
    ["venció ayer", documento(1, 1, dia(-1)), "vencido"],
    [
      "alerta de 60 días, vence en 50",
      documento(1, 1, dia(50), 60),
      "por_vencer",
    ],
    [
      "exigido por el perfil y sin cargar",
      documento(null, 1, null),
      "sin_documento",
    ],
  ])("%s", (_, doc, esperado) => {
    expect(estadoDocumento(doc, HOY)).toBe(esperado);
  });

  test("el resumen del vehículo destaca lo más grave", () => {
    expect(estadoDocumental(vehiculo)).toEqual({
      texto: "1 vencido",
      tono: "danger",
    });
  });
});

describe("lectura del QR del vehículo", () => {
  test.each([
    ["https://controlworldms.cl/vehiculo/qr/17", 17],
    ["http://192.168.1.5:8000/vehiculo/qr/4?x=1", 4],
    [" 23 ", 23],
    ["https://controlworldms.cl/activo/qr/9", null],
    ["hola", null],
  ])("%s", (contenido, esperado) => {
    expect(idDesdeQr(contenido)).toBe(esperado);
  });
});

describe("reglas del checklist", () => {
  test("sin responder, solo los ítems documentales cuentan como resueltos", () => {
    expect(tieneAvance(borradorVacio)).toBe(false);
    expect(
      plantilla.items.filter((i) => estaRespondido(i, RESPUESTA_VACIA)),
    ).toHaveLength(3);
  });

  test("un ítem de foto se resuelve con la foto o marcándolo como no aplica", () => {
    const foto = plantilla.items[3];

    expect(
      estaRespondido(foto, { respuesta: null, observaciones: "", foto: null }),
    ).toBe(false);
    expect(
      estaRespondido(foto, {
        respuesta: "cumple",
        observaciones: "",
        foto: "file:///f.jpg",
      }),
    ).toBe(true);
    expect(
      estaRespondido(foto, {
        respuesta: "no_aplica",
        observaciones: "",
        foto: null,
      }),
    ).toBe(true);
  });

  test('el resumen excluye los "no aplica" y evalúa documentos por vigencia', () => {
    // Aplican 6 de 8. Cumplen: Luces, Foto frontal y Permiso (vigente).
    // No cumplen: Frenos, SOAP (vencido) y Revisión técnica (falta).
    expect(calcularResumen(plantilla, borradorCompleto, vehiculo)).toEqual({
      total: 8,
      cumplen: 3,
      no_cumplen: 3,
      no_aplica: 2,
      porcentaje: 50,
      incidentes: 1,
    });
  });

  test("la carga a enviar lleva un detalle por ítem y solo las fotos que aplican", () => {
    const carga = armarCarga(
      plantilla,
      borradorCompleto,
      vehiculo,
      "file:///firma.png",
    );

    expect(carga.detalles).toHaveLength(8);
    expect(carga.detalles[1]).toEqual({
      item_id: 2,
      cumple: false,
      no_aplica: false,
      observaciones: "pastillas gastadas",
    });
    expect(carga.detalles[2]).toEqual({
      item_id: 3,
      cumple: false,
      no_aplica: true,
      observaciones: null,
    });
    expect(carga.detalles.slice(5).map((d) => d.cumple)).toEqual([
      true,
      false,
      false,
    ]);
    expect(carga.fotos).toEqual([{ item_id: 4, uri: "file:///foto4.jpg" }]);
    expect(carga.incidentes[0].ubicacion).toBeNull();
    expect(carga).toMatchObject({
      client_uuid: "uuid-1",
      vehiculo_id: 4,
      checklist_base_id: 7,
      kilometraje: 132500,
      firma: "file:///firma.png",
    });
  });

  test.each([
    ["", false],
    ["12a", false],
    ["99999999", false],
    ["0", true],
    ["132500", true],
  ])('kilometraje "%s"', (texto, valido) => {
    expect(errorKilometraje(texto) === null).toBe(valido);
  });
});

describe("listas y formato", () => {
  test("la búsqueda de vehículos ignora guiones, mayúsculas y tildes", () => {
    expect(filtrarVehiculos([vehiculo], "abcd-12")).toHaveLength(1);
    expect(filtrarVehiculos([vehiculo], "hilúx")).toHaveLength(1);
    expect(filtrarVehiculos([vehiculo], "ford")).toHaveLength(0);
  });

  test("el estado del registro se rotula como en la web", () => {
    expect(etiquetaRegistro("PENDIENTE", true).texto).toBe("Firma pendiente");
    expect(etiquetaRegistro("PENDIENTE", false).texto).toBe("En revisión");
    expect(etiquetaRegistro("RECHAZADO", false).tono).toBe("danger");
  });

  test("fechas y números", () => {
    expect(fechaCorta("2026-10-01")).toBe("01/10/2026");
    expect(
      diasEntre(new Date(2026, 9, 1, 23, 50), new Date(2026, 9, 2, 0, 10)),
    ).toBe(1);
    expect(km(132010)).toBe("132.010 km");
    expect(km(null)).toBe("Sin registro");
    expect(iniciales("ellian andré soto")).toBe("ES");
    expect(primerNombre("ELLIAN soto")).toBe("Ellian");
    expect(haceCuanto(Date.now() - 5 * 60000)).toBe("hace 5 min");
  });
});
