// MODO FOCO
// Idea: no borramos ni movemos nada. Solo inyectamos una regla CSS que OCULTA
// en el explorador de Obsidian todo lo que no sea la carpeta elegida.
// Cada fila del explorador tiene un atributo data-path="Carpeta/Sub/archivo.md",
// así que podemos decir con CSS: "oculta todo lo que no tenga esta ruta".
import { Notice, TFolder } from "obsidian";
import type FocoExploradorPlugin from "./main";

/** "A/B/C" → ["A", "A/B"] (las carpetas por encima de la elegida) */
function ancestros(ruta: string): string[] {
  const partes = ruta.split("/");
  return partes.slice(0, -1).map((_, i) => partes.slice(0, i + 1).join("/"));
}

/** Escapa comillas y barras para meter la ruta dentro de un selector CSS. */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

export class ModoFoco {
  carpeta: string | null = null;
  private estilo!: HTMLStyleElement;
  private barra!: HTMLElement;

  constructor(private plugin: FocoExploradorPlugin) {}

  iniciar(): void {
    // <style> propio donde escribiremos la regla de ocultar
    this.estilo = document.head.createEl("style", { attr: { id: "foco-explorador-css" } });
    this.plugin.register(() => this.estilo.remove()); // al desactivar el plugin, se borra

    // Indicador en la barra de estado de abajo: "🎯 Foco: X ✕"
    this.barra = this.plugin.addStatusBarItem();
    this.barra.addClass("fe-barra-foco");
    this.barra.setAttr("aria-label", "Clic para salir del modo foco");
    this.barra.onClickEvent(() => this.desactivar());

    // Si al cerrar Obsidian estaba en foco, lo recuperamos
    const guardada = this.plugin.ajustes.carpetaFoco;
    this.pintar();
    if (guardada) this.plugin.app.workspace.onLayoutReady(() => this.activar(guardada));

    // Si renombras o mueves la carpeta en foco, la seguimos
    this.plugin.registerEvent(
      this.plugin.app.vault.on("rename", (archivo, rutaVieja) => {
        if (!this.carpeta) return;
        if (this.carpeta === rutaVieja || this.carpeta.startsWith(rutaVieja + "/")) {
          this.activar(archivo.path + this.carpeta.slice(rutaVieja.length));
        }
      })
    );
    // Si la borras, salimos del foco
    this.plugin.registerEvent(
      this.plugin.app.vault.on("delete", (archivo) => {
        if (this.carpeta && (this.carpeta === archivo.path || this.carpeta.startsWith(archivo.path + "/"))) {
          this.desactivar();
        }
      })
    );
  }

  async activar(ruta: string): Promise<void> {
    const carpeta = this.plugin.app.vault.getAbstractFileByPath(ruta);
    if (!(carpeta instanceof TFolder)) {
      new Notice(`La carpeta "${ruta}" ya no existe. Salgo del modo foco.`);
      await this.desactivar();
      return;
    }
    this.carpeta = ruta;
    this.pintar();
    this.desplegar(ruta);
    this.plugin.ajustes.carpetaFoco = ruta;
    await this.plugin.guardarAjustes();
  }

  async desactivar(): Promise<void> {
    this.carpeta = null;
    this.pintar();
    this.plugin.ajustes.carpetaFoco = null;
    await this.plugin.guardarAjustes();
  }

  /** Escribe (o vacía) la regla CSS y actualiza el indicador de abajo. */
  private pintar(): void {
    if (!this.carpeta) {
      this.estilo.textContent = "";
      this.barra.hide();
      return;
    }

    const visibles = [...ancestros(this.carpeta), this.carpeta];
    // Un :not(...) por cada ruta que SÍ queremos ver
    const excepciones = visibles
      .map((p) => `:not(:has(> .tree-item-self[data-path="${esc(p)}"]))`)
      .join("");

    // OJO: el selector va todo PEGADO, sin espacios ni saltos de línea.
    // En CSS un espacio significa "descendiente de", y cambiaría por completo lo que se oculta.
    // Se lee así: "cada elemento del explorador" + "que NO sea la carpeta ni sus padres"
    //             + "que NO esté dentro de la carpeta" → se oculta.
    const selector =
      ".nav-files-container .tree-item:not(.mod-root):has(> .tree-item-self[data-path])" +
      excepciones +
      `:not(:has(> .tree-item-self[data-path^="${esc(this.carpeta)}/"]))`;

    this.estilo.textContent =
      `${selector} { display: none !important; }\n` +
      `.nav-files-container .tree-item-self[data-path="${esc(this.carpeta)}"] { color: var(--text-accent); font-weight: 600; }`;

    const nombre = this.carpeta.split("/").pop();
    this.barra.setText(`🎯 Foco: ${nombre}  ✕`);
    this.barra.show();
  }

  /** Despliega la carpeta en el explorador para que no tengas que abrirla a mano. */
  private desplegar(ruta: string): void {
    try {
      // fileItems es interno de Obsidian (no documentado); si un día cambia, simplemente no despliega.
      const vista: any = this.plugin.app.workspace.getLeavesOfType("file-explorer")[0]?.view;
      for (const p of [...ancestros(ruta), ruta]) vista?.fileItems?.[p]?.setCollapsed?.(false);
    } catch {
      /* no es grave */
    }
  }
}
