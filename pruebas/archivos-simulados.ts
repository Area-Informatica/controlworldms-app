/**
 * Sistema de archivos en memoria para las pruebas, con la forma de expo-file-system.
 * Permite comprobar qué se descarga y qué se reutiliza sin tocar el disco.
 */
export const PDF = new Uint8Array([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34,
]); // "%PDF-1.4"
export const NO_PDF = new TextEncoder().encode('{"message":"No autorizado"}');

/** Contenido por ruta. */
export const archivos = new Map<string, Uint8Array>();

/** Una entrada por descarga: sirve para contar cuántas veces se fue al servidor. */
export const descargas: string[] = [];

/** Lo que entregará la próxima descarga; por defecto, un PDF válido. */
export const servidor = { respuesta: PDF as Uint8Array | null };

export function reiniciar() {
  archivos.clear();
  descargas.length = 0;
  servidor.respuesta = PDF;
}

const unir = (...partes: (string | { uri: string })[]) =>
  partes
    .map((p) => (typeof p === "string" ? p : p.uri))
    .join("/")
    .replace(/\/+/g, "/");

class Entrada {
  uri: string;

  constructor(...partes: (string | Entrada)[]) {
    this.uri = unir(...partes.map((p) => (p instanceof Entrada ? p.uri : p)));
  }

  get name() {
    return this.uri.split("/").pop() ?? "";
  }
}

export class File extends Entrada {
  static async downloadFileAsync(url: string, destino: File): Promise<File> {
    descargas.push(url);

    if (servidor.respuesta === null) throw new Error("sin conexión");

    archivos.set(destino.uri, servidor.respuesta);

    return destino;
  }

  get exists() {
    return archivos.has(this.uri);
  }

  get size() {
    return archivos.get(this.uri)?.length ?? 0;
  }

  get contentUri() {
    return `content:/${this.uri}`;
  }

  delete() {
    archivos.delete(this.uri);
  }

  open() {
    const datos = archivos.get(this.uri);

    if (!datos) throw new Error("no existe");

    return { readBytesSync: (n: number) => datos.slice(0, n), close: () => {} };
  }
}

export class Directory extends Entrada {
  get exists() {
    return [...archivos.keys()].some((ruta) => ruta.startsWith(this.uri + "/"));
  }

  create() {}

  list(): File[] {
    return [...archivos.keys()]
      .filter(
        (ruta) =>
          ruta.startsWith(this.uri + "/") &&
          !ruta.slice(this.uri.length + 1).includes("/"),
      )
      .map((ruta) => new File(ruta));
  }

  delete() {
    for (const ruta of [...archivos.keys()]) {
      if (ruta.startsWith(this.uri + "/")) archivos.delete(ruta);
    }
  }
}

export const Paths = { document: "/doc", cache: "/cache" };
