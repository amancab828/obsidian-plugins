// VISTA PREVIA del explorador avanzado.
// Recibe la ruta de un archivo y pinta en un panel lo que haya dentro:
// código con colores, notas renderizadas, imágenes o un resumen si no se puede mostrar.
import { App, Component, MarkdownRenderer, Platform, setIcon } from "obsidian";
import * as fs from "fs";
import * as path from "path";
import { abrirPredeterminada } from "./abrir";

const MAX_BYTES = 200 * 1024; // no leemos más de 200 KB para que no se congele

const IMAGENES = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp", "bmp", "ico"]);

// Extensión → nombre de lenguaje que entiende el resaltado de Obsidian
const LENGUAJES: Record<string, string> = {
  java: "java", kt: "kotlin", kts: "kotlin", cs: "csharp", php: "php",
  js: "javascript", mjs: "javascript", ts: "typescript", py: "python",
  html: "html", css: "css", xml: "xml", json: "json", sql: "sql",
  gradle: "groovy", yml: "yaml", yaml: "yaml", sh: "bash", bat: "batch",
  ps1: "powershell", c: "c", cpp: "cpp", h: "c", properties: "properties",
};

export interface DatosPreview {
  ruta: string;
  rutaEnBoveda: string | null; // para que los enlaces de las notas funcionen
  esCarpeta: boolean;
  tamano: number;
  modificado: number;
}

/** Lee como mucho MAX_BYTES del principio del archivo. */
function leerPrincipio(ruta: string, tamano: number): { buffer: Buffer; cortado: boolean } {
  const n = Math.min(tamano, MAX_BYTES);
  const buffer = Buffer.alloc(n);
  const fd = fs.openSync(ruta, "r");
  try {
    fs.readSync(fd, buffer, 0, n, 0);
  } finally {
    fs.closeSync(fd);
  }
  return { buffer, cortado: tamano > MAX_BYTES };
}

/** Un archivo "parece texto" si en sus primeros bytes no hay ningún byte 0. */
const pareceTexto = (b: Buffer) => !b.subarray(0, 8000).includes(0);

export async function pintarPreview(app: App, panel: HTMLElement, d: DatosPreview, componente: Component): Promise<void> {
  panel.empty();
  const nombre = path.basename(d.ruta);
  const ext = path.extname(nombre).slice(1).toLowerCase();

  // Cabecera: nombre + datos
  const cab = panel.createDiv("fe-preview-cabecera");
  setIcon(cab.createSpan("fe-icono"), d.esCarpeta ? "folder" : "file");
  cab.createSpan({ cls: "fe-preview-nombre", text: nombre });
  const fecha = d.modificado ? new Date(d.modificado).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" }) : "";
  panel.createDiv({ cls: "fe-preview-meta", text: d.esCarpeta ? fecha : `${formatear(d.tamano)} · ${fecha}` });

  const cuerpo = panel.createDiv("fe-preview-cuerpo");

  try {
    // 1) Carpeta: contamos lo que tiene
    if (d.esCarpeta) {
      const hijos = fs.readdirSync(d.ruta, { withFileTypes: true });
      const carpetas = hijos.filter((h) => h.isDirectory()).length;
      cuerpo.createDiv({ cls: "fe-preview-info", text: `${carpetas} carpetas · ${hijos.length - carpetas} archivos` });
      return;
    }

    // 2) Imagen: la mostramos usando el "protocolo" interno de Obsidian para archivos locales
    if (IMAGENES.has(ext)) {
      const url = Platform.resourcePathPrefix + d.ruta.replace(/\\/g, "/") + "?" + d.modificado;
      cuerpo.createEl("img", { cls: "fe-preview-img", attr: { src: url } });
      return;
    }

    // 3) Texto (notas y código): leemos solo el principio
    const { buffer, cortado } = leerPrincipio(d.ruta, d.tamano);
    if (!pareceTexto(buffer)) {
      sinPreview(cuerpo, d.ruta);
      return;
    }
    const texto = buffer.toString("utf8");

    if (ext === "md") {
      // Nota: la renderizamos igual que Obsidian
      cuerpo.addClass("markdown-rendered");
      await MarkdownRenderer.render(app, texto, cuerpo, d.rutaEnBoveda ?? "", componente);
    } else {
      // Código: lo metemos en un bloque ``` para que Obsidian le ponga colores.
      // Si el archivo ya contiene ```, usamos una valla más larga para no romperlo.
      const maxComillas = Math.max(2, ...(texto.match(/`+/g) ?? []).map((m) => m.length));
      const valla = "`".repeat(maxComillas + 1);
      const md = `${valla}${LENGUAJES[ext] ?? ""}\n${texto}\n${valla}`;
      await MarkdownRenderer.render(app, md, cuerpo, d.rutaEnBoveda ?? "", componente);
    }

    if (cortado) {
      cuerpo.createDiv({ cls: "fe-preview-info", text: `Archivo grande: solo se muestran los primeros ${formatear(MAX_BYTES)}.` });
    }
  } catch (err) {
    cuerpo.createDiv({ cls: "fe-preview-info", text: `No se puede previsualizar: ${(err as Error).message}` });
  }
}

function sinPreview(cuerpo: HTMLElement, ruta: string): void {
  cuerpo.createDiv({ cls: "fe-preview-info", text: "Este tipo de archivo no tiene vista previa." });
  const b = cuerpo.createEl("button", { text: "Abrir con la app predeterminada" });
  b.addEventListener("click", () => abrirPredeterminada(ruta));
}

export function formatear(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const unidades = ["KB", "MB", "GB"];
  let n = bytes / 1024, i = 0;
  while (n >= 1024 && i < unidades.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(n < 10 ? 1 : 0)} ${unidades[i]}`;
}
