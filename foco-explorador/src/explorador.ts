// EXPLORADOR AVANZADO
// Una pestaña de Obsidian (ItemView) que lee el disco directamente con Node (fs),
// así ve TODO: archivos ocultos, .obsidian, .git, PDFs, proyectos de Android...
import { Component, ItemView, Menu, setIcon, ViewStateResult, WorkspaceLeaf } from "obsidian";
import * as fs from "fs";
import * as path from "path";
import type FocoExploradorPlugin from "./main";
import { abrirPredeterminada, mostrarEnExplorador, moverAPapelera } from "./abrir";
import { formatear as formatearTamano, pintarPreview } from "./preview";

export const VISTA_EXPLORADOR = "foco-explorador-vista";

interface Entrada {
  nombre: string;
  ruta: string;
  esCarpeta: boolean;
  tamano: number;
  modificado: number;
  oculto: boolean;
}

// Icono según la extensión (los nombres son iconos de Lucide, los que usa Obsidian)
const ICONOS: Record<string, string> = {
  md: "file-text", txt: "file-text", pdf: "file-text",
  png: "image", jpg: "image", jpeg: "image", gif: "image", svg: "image", webp: "image",
  mp3: "music", wav: "music", ogg: "music",
  mp4: "video", mkv: "video", webm: "video",
  zip: "file-archive", rar: "file-archive", "7z": "file-archive",
  java: "file-code", kt: "file-code", ts: "file-code", js: "file-code", cs: "file-code",
  php: "file-code", py: "file-code", html: "file-code", css: "file-code", xml: "file-code",
  json: "file-code", sql: "file-code", gradle: "file-code", kts: "file-code",
};

export class ExploradorView extends ItemView {
  rutaActual: string;
  private historial: string[] = []; // para el botón ←
  private adelante: string[] = [];  // para el botón →
  private seleccionada: string | null = null;
  private mostrarOcultos: boolean;
  private filtro = "";

  // Elementos de la interfaz
  private inputRuta!: HTMLInputElement;
  private lista!: HTMLElement;
  private pie!: HTMLElement;
  private btnAtras!: HTMLElement;
  private btnAdelante!: HTMLElement;
  private btnOcultos!: HTMLElement;
  private panelPreview!: HTMLElement;
  private compPreview: Component | null = null; // "dueño" de lo que se renderiza en la vista previa

  constructor(leaf: WorkspaceLeaf, private plugin: FocoExploradorPlugin) {
    super(leaf);
    this.rutaActual = plugin.rutaBoveda();
    this.mostrarOcultos = plugin.ajustes.mostrarOcultos;
  }

  getViewType() { return VISTA_EXPLORADOR; }
  getIcon() { return "folder-search"; }
  getDisplayText() { return `Explorador: ${path.basename(this.rutaActual) || this.rutaActual}`; }

  // Obsidian llama a setState al abrir la pestaña con una ruta concreta
  async setState(state: any, result: ViewStateResult): Promise<void> {
    if (state?.ruta && typeof state.ruta === "string") this.navegar(state.ruta, false);
    await super.setState(state, result);
  }
  // ...y getState para recordar dónde estabas si cierras y abres Obsidian
  getState(): Record<string, unknown> {
    return { ...super.getState(), ruta: this.rutaActual };
  }

  async onOpen(): Promise<void> {
    this.construirInterfaz();
    this.cargar();
  }

  // ───────────── Interfaz ─────────────

  private construirInterfaz(): void {
    const c = this.contentEl;
    c.empty();
    c.addClass("fe-explorador");

    const barra = c.createDiv("fe-toolbar");
    this.btnAtras = this.boton(barra, "arrow-left", "Atrás", () => this.atras());
    this.btnAdelante = this.boton(barra, "arrow-right", "Adelante", () => this.avanzar());
    this.boton(barra, "arrow-up", "Carpeta superior", () => this.subir());
    this.boton(barra, "home", "Ir a la bóveda", () => this.navegar(this.plugin.rutaBoveda()));
    this.boton(barra, "refresh-cw", "Recargar", () => this.cargar());

    this.inputRuta = barra.createEl("input", { type: "text", cls: "fe-ruta" });
    this.inputRuta.setAttr("spellcheck", "false");
    this.inputRuta.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.navegar(this.inputRuta.value.trim());
    });

    const buscar = barra.createEl("input", { type: "search", cls: "fe-filtro", placeholder: "Filtrar…" });
    buscar.addEventListener("input", () => { this.filtro = buscar.value.toLowerCase(); this.cargar(); });

    this.btnOcultos = this.boton(barra, "eye", "Mostrar/ocultar archivos ocultos", () => {
      this.mostrarOcultos = !this.mostrarOcultos;
      this.cargar();
    });
    this.boton(barra, "external-link", "Abrir esta carpeta en…", (e) =>
      this.menuCarpeta(this.rutaActual).showAtMouseEvent(e)
    );

    this.boton(barra, "panel-right", "Mostrar/ocultar vista previa", () => {
      this.plugin.ajustes.mostrarPreview = !this.plugin.ajustes.mostrarPreview;
      this.plugin.guardarAjustes();
      this.panelPreview.toggle(this.plugin.ajustes.mostrarPreview);
    });

    // Cuerpo: la lista a la izquierda y la vista previa a la derecha
    const cuerpo = c.createDiv("fe-cuerpo");
    this.lista = cuerpo.createDiv("fe-lista");
    this.panelPreview = cuerpo.createDiv("fe-preview");
    this.panelPreview.toggle(this.plugin.ajustes.mostrarPreview);
    this.panelPreview.createDiv({ cls: "fe-preview-info", text: "Haz clic en un archivo para verlo aquí." });
    // Clic derecho en un hueco vacío = opciones de la carpeta actual
    this.lista.addEventListener("contextmenu", (e) => {
      if (e.target === this.lista) { e.preventDefault(); this.menuCarpeta(this.rutaActual).showAtMouseEvent(e); }
    });

    this.pie = c.createDiv("fe-pie");

    // Atajos: Retroceso = subir, Enter = abrir el seleccionado
    c.tabIndex = 0;
    c.addEventListener("keydown", (e) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if (e.key === "Backspace") this.subir();
      if (e.key === "Enter" && this.seleccionada) this.abrir(this.seleccionada);
    });
  }

  private boton(padre: HTMLElement, icono: string, titulo: string, accion: (e: MouseEvent) => void): HTMLElement {
    const b = padre.createDiv({ cls: "clickable-icon fe-boton", attr: { "aria-label": titulo } });
    setIcon(b, icono);
    b.addEventListener("click", accion);
    return b;
  }

  // ───────────── Navegación ─────────────

  navegar(ruta: string, guardarHistorial = true): void {
    const destino = path.resolve(ruta);
    let esCarpeta = false;
    try { esCarpeta = fs.statSync(destino).isDirectory(); } catch { /* no existe */ }
    if (!esCarpeta) {
      this.inputRuta?.addClass("fe-error");
      setTimeout(() => this.inputRuta?.removeClass("fe-error"), 800);
      return;
    }
    if (guardarHistorial && destino !== this.rutaActual) {
      this.historial.push(this.rutaActual);
      this.adelante = [];
    }
    this.rutaActual = destino;
    this.seleccionada = null;
    this.cargar();
    this.limpiarPreview();
    // Actualiza el título de la pestaña (método interno, por eso el "as any")
    (this.leaf as any).updateHeader?.();
    this.app.workspace.requestSaveLayout();
  }

  private atras(): void {
    const anterior = this.historial.pop();
    if (!anterior) return;
    this.adelante.push(this.rutaActual);
    this.navegar(anterior, false);
  }

  private avanzar(): void {
    const siguiente = this.adelante.pop();
    if (!siguiente) return;
    this.historial.push(this.rutaActual);
    this.navegar(siguiente, false);
  }

  private subir(): void {
    const padre = path.dirname(this.rutaActual);
    if (padre !== this.rutaActual) this.navegar(padre); // en C:\ el padre es él mismo
  }

  // ───────────── Leer el disco y pintar la lista ─────────────

  private leerCarpeta(): Entrada[] {
    const entradas: Entrada[] = [];
    for (const d of fs.readdirSync(this.rutaActual, { withFileTypes: true })) {
      const ruta = path.join(this.rutaActual, d.name);
      let tamano = 0, modificado = 0, esCarpeta = d.isDirectory();
      try {
        const st = fs.statSync(ruta);
        esCarpeta = st.isDirectory();
        tamano = st.size;
        modificado = st.mtimeMs;
      } catch { /* archivos de sistema que no se dejan leer: los mostramos igual */ }
      const oculto = d.name.startsWith(".") || d.name.startsWith("$") || d.name === "desktop.ini";
      entradas.push({ nombre: d.name, ruta, esCarpeta, tamano, modificado, oculto });
    }
    // Carpetas primero, luego por nombre (numeric: "Tema2" va antes que "Tema10")
    return entradas.sort((a, b) =>
      a.esCarpeta !== b.esCarpeta
        ? (a.esCarpeta ? -1 : 1)
        : a.nombre.localeCompare(b.nombre, "es", { numeric: true, sensitivity: "base" })
    );
  }

  cargar(): void {
    if (!this.lista) return;
    this.inputRuta.value = this.rutaActual;
    this.btnAtras.toggleClass("is-disabled", this.historial.length === 0);
    this.btnAdelante.toggleClass("is-disabled", this.adelante.length === 0);
    setIcon(this.btnOcultos, this.mostrarOcultos ? "eye" : "eye-off");
    this.lista.empty();

    let entradas: Entrada[];
    try {
      entradas = this.leerCarpeta();
    } catch (err) {
      this.lista.createDiv({ cls: "fe-vacio", text: `No se puede leer esta carpeta: ${(err as Error).message}` });
      this.pie.setText("");
      return;
    }

    const visibles = entradas.filter(
      (e) => (this.mostrarOcultos || !e.oculto) && (!this.filtro || e.nombre.toLowerCase().includes(this.filtro))
    );

    const cab = this.lista.createDiv("fe-fila fe-cabecera");
    cab.createSpan({ text: "" });
    cab.createSpan({ text: "Nombre" });
    cab.createSpan({ text: "Modificado" });
    cab.createSpan({ text: "Tamaño" });

    for (const e of visibles) this.pintarFila(e);

    if (visibles.length === 0) this.lista.createDiv({ cls: "fe-vacio", text: "Carpeta vacía" });
    const ocultos = entradas.length - entradas.filter((e) => !e.oculto).length;
    this.pie.setText(`${visibles.length} elementos` + (ocultos && !this.mostrarOcultos ? ` · ${ocultos} ocultos` : ""));
  }

  private pintarFila(e: Entrada): void {
    const fila = this.lista.createDiv("fe-fila");
    if (e.oculto) fila.addClass("fe-oculto");
    if (e.ruta === this.seleccionada) fila.addClass("is-selected");

    const ext = path.extname(e.nombre).slice(1).toLowerCase();
    setIcon(fila.createSpan("fe-icono"), e.esCarpeta ? "folder" : ICONOS[ext] ?? "file");
    fila.createSpan({ cls: "fe-nombre", text: e.nombre });
    fila.createSpan({ cls: "fe-fecha", text: e.modificado ? new Date(e.modificado).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" }) : "" });
    fila.createSpan({ cls: "fe-tamano", text: e.esCarpeta ? "" : formatearTamano(e.tamano) });

    fila.addEventListener("click", () => {
      this.lista.querySelectorAll(".is-selected").forEach((n) => n.removeClass("is-selected"));
      fila.addClass("is-selected");
      this.seleccionada = e.ruta;
      this.previsualizar(e);
    });
    fila.addEventListener("dblclick", () => this.abrir(e.ruta));
    fila.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      fila.click();
      (e.esCarpeta ? this.menuCarpeta(e.ruta) : this.menuArchivo(e.ruta)).showAtMouseEvent(ev);
    });
  }

  /** Deja el panel de vista previa vacío (al cambiar de carpeta). */
  private limpiarPreview(): void {
    if (!this.panelPreview) return;
    if (this.compPreview) { this.removeChild(this.compPreview); this.compPreview = null; }
    this.panelPreview.empty();
    this.panelPreview.createDiv({ cls: "fe-preview-info", text: "Haz clic en un archivo para verlo aquí." });
  }

  /** Pinta la entrada en el panel de vista previa (si está visible). */
  private previsualizar(e: Entrada): void {
    if (!this.plugin.ajustes.mostrarPreview) return;
    // Lo renderizado antes (p. ej. una nota) se "descarga" para no acumular basura en memoria
    if (this.compPreview) this.removeChild(this.compPreview);
    this.compPreview = this.addChild(new Component());
    pintarPreview(this.app, this.panelPreview, {
      ruta: e.ruta,
      rutaEnBoveda: this.plugin.rutaRelativa(e.ruta),
      esCarpeta: e.esCarpeta,
      tamano: e.tamano,
      modificado: e.modificado,
    }, this.compPreview);
  }

  /** Doble clic: entrar en la carpeta o abrir el archivo. */
  private abrir(ruta: string): void {
    let esCarpeta = false;
    try { esCarpeta = fs.statSync(ruta).isDirectory(); } catch { /* */ }
    if (esCarpeta) this.navegar(ruta);
    else this.plugin.abrirArchivo(ruta);
  }

  // ───────────── Menús de clic derecho ─────────────

  /** "Mover a la papelera" (no se ofrece para la carpeta en la que estás dentro). */
  private opcionPapelera(m: Menu, ruta: string): void {
    if (ruta === this.rutaActual) return;
    m.addSeparator();
    m.addItem((i) =>
      i.setTitle("Mover a la papelera").setIcon("trash-2").setWarning(true).onClick(async () => {
        if (await moverAPapelera(ruta)) { this.limpiarPreview(); this.cargar(); }
      })
    );
  }

  private menuArchivo(ruta: string): Menu {
    const m = new Menu();
    m.addItem((i) => i.setTitle("Abrir").setIcon("file").onClick(() => this.plugin.abrirArchivo(ruta)));
    m.addItem((i) => i.setTitle("Abrir con la app predeterminada").setIcon("app-window").onClick(() => abrirPredeterminada(ruta)));
    m.addItem((i) => i.setTitle("Mostrar en el Explorador de Windows").setIcon("folder-open").onClick(() => mostrarEnExplorador(ruta)));
    m.addSeparator();
    m.addItem((i) => i.setTitle("Copiar ruta").setIcon("copy").onClick(() => navigator.clipboard.writeText(ruta)));
    this.opcionPapelera(m, ruta);
    return m;
  }

  private menuCarpeta(ruta: string): Menu {
    const m = new Menu();
    if (ruta !== this.rutaActual) {
      m.addItem((i) => i.setTitle("Abrir").setIcon("folder").onClick(() => this.navegar(ruta)));
    }
    // Opciones comunes (IntelliJ, Android Studio, VS Code, Explorador, foco)
    this.plugin.opcionesCarpeta(m, ruta, false);
    m.addSeparator();
    m.addItem((i) => i.setTitle("Copiar ruta").setIcon("copy").onClick(() => navigator.clipboard.writeText(ruta)));
    this.opcionPapelera(m, ruta);
    return m;
  }
}
