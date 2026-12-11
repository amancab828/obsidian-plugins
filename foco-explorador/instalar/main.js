"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => FocoExploradorPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian6 = require("obsidian");
var fs5 = __toESM(require("fs"));
var path4 = __toESM(require("path"));

// src/foco.ts
var import_obsidian = require("obsidian");
function ancestros(ruta) {
  const partes = ruta.split("/");
  return partes.slice(0, -1).map((_, i) => partes.slice(0, i + 1).join("/"));
}
var esc = (s) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
var ModoFoco = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.carpeta = null;
  }
  iniciar() {
    this.estilo = document.head.createEl("style", { attr: { id: "foco-explorador-css" } });
    this.plugin.register(() => this.estilo.remove());
    this.barra = this.plugin.addStatusBarItem();
    this.barra.addClass("fe-barra-foco");
    this.barra.setAttr("aria-label", "Clic para salir del modo foco");
    this.barra.onClickEvent(() => this.desactivar());
    const guardada = this.plugin.ajustes.carpetaFoco;
    this.pintar();
    if (guardada) this.plugin.app.workspace.onLayoutReady(() => this.activar(guardada));
    this.plugin.registerEvent(
      this.plugin.app.vault.on("rename", (archivo, rutaVieja) => {
        if (!this.carpeta) return;
        if (this.carpeta === rutaVieja || this.carpeta.startsWith(rutaVieja + "/")) {
          this.activar(archivo.path + this.carpeta.slice(rutaVieja.length));
        }
      })
    );
    this.plugin.registerEvent(
      this.plugin.app.vault.on("delete", (archivo) => {
        if (this.carpeta && (this.carpeta === archivo.path || this.carpeta.startsWith(archivo.path + "/"))) {
          this.desactivar();
        }
      })
    );
  }
  async activar(ruta) {
    const carpeta = this.plugin.app.vault.getAbstractFileByPath(ruta);
    if (!(carpeta instanceof import_obsidian.TFolder)) {
      new import_obsidian.Notice(`La carpeta "${ruta}" ya no existe. Salgo del modo foco.`);
      await this.desactivar();
      return;
    }
    this.carpeta = ruta;
    this.pintar();
    this.desplegar(ruta);
    this.plugin.ajustes.carpetaFoco = ruta;
    await this.plugin.guardarAjustes();
  }
  async desactivar() {
    this.carpeta = null;
    this.pintar();
    this.plugin.ajustes.carpetaFoco = null;
    await this.plugin.guardarAjustes();
  }
  /** Escribe (o vacía) la regla CSS y actualiza el indicador de abajo. */
  pintar() {
    if (!this.carpeta) {
      this.estilo.textContent = "";
      this.barra.hide();
      return;
    }
    const visibles = [...ancestros(this.carpeta), this.carpeta];
    const excepciones = visibles.map((p) => `:not(:has(> .tree-item-self[data-path="${esc(p)}"]))`).join("");
    const selector = ".nav-files-container .tree-item:not(.mod-root):has(> .tree-item-self[data-path])" + excepciones + `:not(:has(> .tree-item-self[data-path^="${esc(this.carpeta)}/"]))`;
    this.estilo.textContent = `${selector} { display: none !important; }
.nav-files-container .tree-item-self[data-path="${esc(this.carpeta)}"] { color: var(--text-accent); font-weight: 600; }`;
    const nombre = this.carpeta.split("/").pop();
    this.barra.setText(`\u{1F3AF} Foco: ${nombre}  \u2715`);
    this.barra.show();
  }
  /** Despliega la carpeta en el explorador para que no tengas que abrirla a mano. */
  desplegar(ruta) {
    try {
      const vista = this.plugin.app.workspace.getLeavesOfType("file-explorer")[0]?.view;
      for (const p of [...ancestros(ruta), ruta]) vista?.fileItems?.[p]?.setCollapsed?.(false);
    } catch {
    }
  }
};

// src/explorador.ts
var import_obsidian4 = require("obsidian");
var fs3 = __toESM(require("fs"));
var path2 = __toESM(require("path"));

// src/abrir.ts
var import_child_process = require("child_process");
var fs = __toESM(require("fs"));
var import_obsidian2 = require("obsidian");
var import_electron = require("electron");
function abrirConPrograma(exe, carpeta, nombre) {
  if (!exe) {
    new import_obsidian2.Notice(`Configura la ruta de ${nombre} en los ajustes del complemento.`);
    return;
  }
  if (!fs.existsSync(exe)) {
    new import_obsidian2.Notice(`No encuentro ${nombre} en:
${exe}
Revisa la ruta en los ajustes.`);
    return;
  }
  try {
    const esScript = /\.(bat|cmd)$/i.test(exe);
    const hijo = esScript ? (0, import_child_process.spawn)(`"${exe}"`, [`"${carpeta}"`], { detached: true, stdio: "ignore", shell: true }) : (0, import_child_process.spawn)(exe, [carpeta], { detached: true, stdio: "ignore" });
    hijo.on("error", (err) => new import_obsidian2.Notice(`Error al abrir ${nombre}: ${err.message}`));
    hijo.unref();
    new import_obsidian2.Notice(`Abriendo en ${nombre}\u2026`);
  } catch (err) {
    new import_obsidian2.Notice(`Error al abrir ${nombre}: ${err.message}`);
  }
}
function mostrarEnExplorador(ruta) {
  import_electron.shell.showItemInFolder(ruta);
}
async function moverAPapelera(ruta) {
  try {
    try {
      await import_electron.shell.trashItem(ruta);
    } catch {
      await papeleraConPowerShell(ruta);
    }
    new import_obsidian2.Notice("Movido a la papelera");
    return true;
  } catch (err) {
    new import_obsidian2.Notice(`No se pudo mover a la papelera: ${err.message}`);
    return false;
  }
}
function papeleraConPowerShell(ruta) {
  const comando = "Add-Type -AssemblyName Microsoft.VisualBasic; $r = $env:FE_RUTA; if (Test-Path -LiteralPath $r -PathType Container) { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($r, 'OnlyErrorDialogs', 'SendToRecycleBin') } else { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($r, 'OnlyErrorDialogs', 'SendToRecycleBin') }";
  return new Promise((resolve2, reject) => {
    (0, import_child_process.execFile)(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", comando],
      { env: { ...process.env, FE_RUTA: ruta }, windowsHide: true },
      (err, _salida, errores) => err ? reject(new Error(errores || err.message)) : resolve2()
    );
  });
}
async function abrirPredeterminada(ruta) {
  const error = await import_electron.shell.openPath(ruta);
  if (error) new import_obsidian2.Notice(`No se pudo abrir: ${error}`);
}

// src/preview.ts
var import_obsidian3 = require("obsidian");
var fs2 = __toESM(require("fs"));
var path = __toESM(require("path"));
var MAX_BYTES = 200 * 1024;
var IMAGENES = /* @__PURE__ */ new Set(["png", "jpg", "jpeg", "gif", "svg", "webp", "bmp", "ico"]);
var LENGUAJES = {
  java: "java",
  kt: "kotlin",
  kts: "kotlin",
  cs: "csharp",
  php: "php",
  js: "javascript",
  mjs: "javascript",
  ts: "typescript",
  py: "python",
  html: "html",
  css: "css",
  xml: "xml",
  json: "json",
  sql: "sql",
  gradle: "groovy",
  yml: "yaml",
  yaml: "yaml",
  sh: "bash",
  bat: "batch",
  ps1: "powershell",
  c: "c",
  cpp: "cpp",
  h: "c",
  properties: "properties"
};
function leerPrincipio(ruta, tamano) {
  const n = Math.min(tamano, MAX_BYTES);
  const buffer = Buffer.alloc(n);
  const fd = fs2.openSync(ruta, "r");
  try {
    fs2.readSync(fd, buffer, 0, n, 0);
  } finally {
    fs2.closeSync(fd);
  }
  return { buffer, cortado: tamano > MAX_BYTES };
}
var pareceTexto = (b) => !b.subarray(0, 8e3).includes(0);
async function pintarPreview(app, panel, d, componente) {
  panel.empty();
  const nombre = path.basename(d.ruta);
  const ext = path.extname(nombre).slice(1).toLowerCase();
  const cab = panel.createDiv("fe-preview-cabecera");
  (0, import_obsidian3.setIcon)(cab.createSpan("fe-icono"), d.esCarpeta ? "folder" : "file");
  cab.createSpan({ cls: "fe-preview-nombre", text: nombre });
  const fecha = d.modificado ? new Date(d.modificado).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" }) : "";
  panel.createDiv({ cls: "fe-preview-meta", text: d.esCarpeta ? fecha : `${formatear(d.tamano)} \xB7 ${fecha}` });
  const cuerpo = panel.createDiv("fe-preview-cuerpo");
  try {
    if (d.esCarpeta) {
      const hijos = fs2.readdirSync(d.ruta, { withFileTypes: true });
      const carpetas = hijos.filter((h) => h.isDirectory()).length;
      cuerpo.createDiv({ cls: "fe-preview-info", text: `${carpetas} carpetas \xB7 ${hijos.length - carpetas} archivos` });
      return;
    }
    if (IMAGENES.has(ext)) {
      const url = import_obsidian3.Platform.resourcePathPrefix + d.ruta.replace(/\\/g, "/") + "?" + d.modificado;
      cuerpo.createEl("img", { cls: "fe-preview-img", attr: { src: url } });
      return;
    }
    const { buffer, cortado } = leerPrincipio(d.ruta, d.tamano);
    if (!pareceTexto(buffer)) {
      sinPreview(cuerpo, d.ruta);
      return;
    }
    const texto = buffer.toString("utf8");
    if (ext === "md") {
      cuerpo.addClass("markdown-rendered");
      await import_obsidian3.MarkdownRenderer.render(app, texto, cuerpo, d.rutaEnBoveda ?? "", componente);
    } else {
      const maxComillas = Math.max(2, ...(texto.match(/`+/g) ?? []).map((m) => m.length));
      const valla = "`".repeat(maxComillas + 1);
      const md = `${valla}${LENGUAJES[ext] ?? ""}
${texto}
${valla}`;
      await import_obsidian3.MarkdownRenderer.render(app, md, cuerpo, d.rutaEnBoveda ?? "", componente);
    }
    if (cortado) {
      cuerpo.createDiv({ cls: "fe-preview-info", text: `Archivo grande: solo se muestran los primeros ${formatear(MAX_BYTES)}.` });
    }
  } catch (err) {
    cuerpo.createDiv({ cls: "fe-preview-info", text: `No se puede previsualizar: ${err.message}` });
  }
}
function sinPreview(cuerpo, ruta) {
  cuerpo.createDiv({ cls: "fe-preview-info", text: "Este tipo de archivo no tiene vista previa." });
  const b = cuerpo.createEl("button", { text: "Abrir con la app predeterminada" });
  b.addEventListener("click", () => abrirPredeterminada(ruta));
}
function formatear(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const unidades = ["KB", "MB", "GB"];
  let n = bytes / 1024, i = 0;
  while (n >= 1024 && i < unidades.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n < 10 ? 1 : 0)} ${unidades[i]}`;
}

// src/explorador.ts
var VISTA_EXPLORADOR = "foco-explorador-vista";
var ICONOS = {
  md: "file-text",
  txt: "file-text",
  pdf: "file-text",
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  svg: "image",
  webp: "image",
  mp3: "music",
  wav: "music",
  ogg: "music",
  mp4: "video",
  mkv: "video",
  webm: "video",
  zip: "file-archive",
  rar: "file-archive",
  "7z": "file-archive",
  java: "file-code",
  kt: "file-code",
  ts: "file-code",
  js: "file-code",
  cs: "file-code",
  php: "file-code",
  py: "file-code",
  html: "file-code",
  css: "file-code",
  xml: "file-code",
  json: "file-code",
  sql: "file-code",
  gradle: "file-code",
  kts: "file-code"
};
var ExploradorView = class extends import_obsidian4.ItemView {
  // "dueño" de lo que se renderiza en la vista previa
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.historial = [];
    // para el botón ←
    this.adelante = [];
    // para el botón →
    this.seleccionada = null;
    this.filtro = "";
    this.compPreview = null;
    this.rutaActual = plugin.rutaBoveda();
    this.mostrarOcultos = plugin.ajustes.mostrarOcultos;
  }
  getViewType() {
    return VISTA_EXPLORADOR;
  }
  getIcon() {
    return "folder-search";
  }
  getDisplayText() {
    return `Explorador: ${path2.basename(this.rutaActual) || this.rutaActual}`;
  }
  // Obsidian llama a setState al abrir la pestaña con una ruta concreta
  async setState(state, result) {
    if (state?.ruta && typeof state.ruta === "string") this.navegar(state.ruta, false);
    await super.setState(state, result);
  }
  // ...y getState para recordar dónde estabas si cierras y abres Obsidian
  getState() {
    return { ...super.getState(), ruta: this.rutaActual };
  }
  async onOpen() {
    this.construirInterfaz();
    this.cargar();
  }
  // ───────────── Interfaz ─────────────
  construirInterfaz() {
    const c = this.contentEl;
    c.empty();
    c.addClass("fe-explorador");
    const barra = c.createDiv("fe-toolbar");
    this.btnAtras = this.boton(barra, "arrow-left", "Atr\xE1s", () => this.atras());
    this.btnAdelante = this.boton(barra, "arrow-right", "Adelante", () => this.avanzar());
    this.boton(barra, "arrow-up", "Carpeta superior", () => this.subir());
    this.boton(barra, "home", "Ir a la b\xF3veda", () => this.navegar(this.plugin.rutaBoveda()));
    this.boton(barra, "refresh-cw", "Recargar", () => this.cargar());
    this.inputRuta = barra.createEl("input", { type: "text", cls: "fe-ruta" });
    this.inputRuta.setAttr("spellcheck", "false");
    this.inputRuta.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.navegar(this.inputRuta.value.trim());
    });
    const buscar = barra.createEl("input", { type: "search", cls: "fe-filtro", placeholder: "Filtrar\u2026" });
    buscar.addEventListener("input", () => {
      this.filtro = buscar.value.toLowerCase();
      this.cargar();
    });
    this.btnOcultos = this.boton(barra, "eye", "Mostrar/ocultar archivos ocultos", () => {
      this.mostrarOcultos = !this.mostrarOcultos;
      this.cargar();
    });
    this.boton(
      barra,
      "external-link",
      "Abrir esta carpeta en\u2026",
      (e) => this.menuCarpeta(this.rutaActual).showAtMouseEvent(e)
    );
    this.boton(barra, "panel-right", "Mostrar/ocultar vista previa", () => {
      this.plugin.ajustes.mostrarPreview = !this.plugin.ajustes.mostrarPreview;
      this.plugin.guardarAjustes();
      this.panelPreview.toggle(this.plugin.ajustes.mostrarPreview);
    });
    const cuerpo = c.createDiv("fe-cuerpo");
    this.lista = cuerpo.createDiv("fe-lista");
    this.panelPreview = cuerpo.createDiv("fe-preview");
    this.panelPreview.toggle(this.plugin.ajustes.mostrarPreview);
    this.panelPreview.createDiv({ cls: "fe-preview-info", text: "Haz clic en un archivo para verlo aqu\xED." });
    this.lista.addEventListener("contextmenu", (e) => {
      if (e.target === this.lista) {
        e.preventDefault();
        this.menuCarpeta(this.rutaActual).showAtMouseEvent(e);
      }
    });
    this.pie = c.createDiv("fe-pie");
    c.tabIndex = 0;
    c.addEventListener("keydown", (e) => {
      if (e.target.tagName === "INPUT") return;
      if (e.key === "Backspace") this.subir();
      if (e.key === "Enter" && this.seleccionada) this.abrir(this.seleccionada);
    });
  }
  boton(padre, icono, titulo, accion) {
    const b = padre.createDiv({ cls: "clickable-icon fe-boton", attr: { "aria-label": titulo } });
    (0, import_obsidian4.setIcon)(b, icono);
    b.addEventListener("click", accion);
    return b;
  }
  // ───────────── Navegación ─────────────
  navegar(ruta, guardarHistorial = true) {
    const destino = path2.resolve(ruta);
    let esCarpeta = false;
    try {
      esCarpeta = fs3.statSync(destino).isDirectory();
    } catch {
    }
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
    this.leaf.updateHeader?.();
    this.app.workspace.requestSaveLayout();
  }
  atras() {
    const anterior = this.historial.pop();
    if (!anterior) return;
    this.adelante.push(this.rutaActual);
    this.navegar(anterior, false);
  }
  avanzar() {
    const siguiente = this.adelante.pop();
    if (!siguiente) return;
    this.historial.push(this.rutaActual);
    this.navegar(siguiente, false);
  }
  subir() {
    const padre = path2.dirname(this.rutaActual);
    if (padre !== this.rutaActual) this.navegar(padre);
  }
  // ───────────── Leer el disco y pintar la lista ─────────────
  leerCarpeta() {
    const entradas = [];
    for (const d of fs3.readdirSync(this.rutaActual, { withFileTypes: true })) {
      const ruta = path2.join(this.rutaActual, d.name);
      let tamano = 0, modificado = 0, esCarpeta = d.isDirectory();
      try {
        const st = fs3.statSync(ruta);
        esCarpeta = st.isDirectory();
        tamano = st.size;
        modificado = st.mtimeMs;
      } catch {
      }
      const oculto = d.name.startsWith(".") || d.name.startsWith("$") || d.name === "desktop.ini";
      entradas.push({ nombre: d.name, ruta, esCarpeta, tamano, modificado, oculto });
    }
    return entradas.sort(
      (a, b) => a.esCarpeta !== b.esCarpeta ? a.esCarpeta ? -1 : 1 : a.nombre.localeCompare(b.nombre, "es", { numeric: true, sensitivity: "base" })
    );
  }
  cargar() {
    if (!this.lista) return;
    this.inputRuta.value = this.rutaActual;
    this.btnAtras.toggleClass("is-disabled", this.historial.length === 0);
    this.btnAdelante.toggleClass("is-disabled", this.adelante.length === 0);
    (0, import_obsidian4.setIcon)(this.btnOcultos, this.mostrarOcultos ? "eye" : "eye-off");
    this.lista.empty();
    let entradas;
    try {
      entradas = this.leerCarpeta();
    } catch (err) {
      this.lista.createDiv({ cls: "fe-vacio", text: `No se puede leer esta carpeta: ${err.message}` });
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
    cab.createSpan({ text: "Tama\xF1o" });
    for (const e of visibles) this.pintarFila(e);
    if (visibles.length === 0) this.lista.createDiv({ cls: "fe-vacio", text: "Carpeta vac\xEDa" });
    const ocultos = entradas.length - entradas.filter((e) => !e.oculto).length;
    this.pie.setText(`${visibles.length} elementos` + (ocultos && !this.mostrarOcultos ? ` \xB7 ${ocultos} ocultos` : ""));
  }
  pintarFila(e) {
    const fila = this.lista.createDiv("fe-fila");
    if (e.oculto) fila.addClass("fe-oculto");
    if (e.ruta === this.seleccionada) fila.addClass("is-selected");
    const ext = path2.extname(e.nombre).slice(1).toLowerCase();
    (0, import_obsidian4.setIcon)(fila.createSpan("fe-icono"), e.esCarpeta ? "folder" : ICONOS[ext] ?? "file");
    fila.createSpan({ cls: "fe-nombre", text: e.nombre });
    fila.createSpan({ cls: "fe-fecha", text: e.modificado ? new Date(e.modificado).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" }) : "" });
    fila.createSpan({ cls: "fe-tamano", text: e.esCarpeta ? "" : formatear(e.tamano) });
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
  limpiarPreview() {
    if (!this.panelPreview) return;
    if (this.compPreview) {
      this.removeChild(this.compPreview);
      this.compPreview = null;
    }
    this.panelPreview.empty();
    this.panelPreview.createDiv({ cls: "fe-preview-info", text: "Haz clic en un archivo para verlo aqu\xED." });
  }
  /** Pinta la entrada en el panel de vista previa (si está visible). */
  previsualizar(e) {
    if (!this.plugin.ajustes.mostrarPreview) return;
    if (this.compPreview) this.removeChild(this.compPreview);
    this.compPreview = this.addChild(new import_obsidian4.Component());
    pintarPreview(this.app, this.panelPreview, {
      ruta: e.ruta,
      rutaEnBoveda: this.plugin.rutaRelativa(e.ruta),
      esCarpeta: e.esCarpeta,
      tamano: e.tamano,
      modificado: e.modificado
    }, this.compPreview);
  }
  /** Doble clic: entrar en la carpeta o abrir el archivo. */
  abrir(ruta) {
    let esCarpeta = false;
    try {
      esCarpeta = fs3.statSync(ruta).isDirectory();
    } catch {
    }
    if (esCarpeta) this.navegar(ruta);
    else this.plugin.abrirArchivo(ruta);
  }
  // ───────────── Menús de clic derecho ─────────────
  /** "Mover a la papelera" (no se ofrece para la carpeta en la que estás dentro). */
  opcionPapelera(m, ruta) {
    if (ruta === this.rutaActual) return;
    m.addSeparator();
    m.addItem(
      (i) => i.setTitle("Mover a la papelera").setIcon("trash-2").setWarning(true).onClick(async () => {
        if (await moverAPapelera(ruta)) {
          this.limpiarPreview();
          this.cargar();
        }
      })
    );
  }
  menuArchivo(ruta) {
    const m = new import_obsidian4.Menu();
    m.addItem((i) => i.setTitle("Abrir").setIcon("file").onClick(() => this.plugin.abrirArchivo(ruta)));
    m.addItem((i) => i.setTitle("Abrir con la app predeterminada").setIcon("app-window").onClick(() => abrirPredeterminada(ruta)));
    m.addItem((i) => i.setTitle("Mostrar en el Explorador de Windows").setIcon("folder-open").onClick(() => mostrarEnExplorador(ruta)));
    m.addSeparator();
    m.addItem((i) => i.setTitle("Copiar ruta").setIcon("copy").onClick(() => navigator.clipboard.writeText(ruta)));
    this.opcionPapelera(m, ruta);
    return m;
  }
  menuCarpeta(ruta) {
    const m = new import_obsidian4.Menu();
    if (ruta !== this.rutaActual) {
      m.addItem((i) => i.setTitle("Abrir").setIcon("folder").onClick(() => this.navegar(ruta)));
    }
    this.plugin.opcionesCarpeta(m, ruta, false);
    m.addSeparator();
    m.addItem((i) => i.setTitle("Copiar ruta").setIcon("copy").onClick(() => navigator.clipboard.writeText(ruta)));
    this.opcionPapelera(m, ruta);
    return m;
  }
};

// src/ajustes.ts
var import_obsidian5 = require("obsidian");
var fs4 = __toESM(require("fs"));
var path3 = __toESM(require("path"));
var CLAVES_RUTAS = ["rutaIntelliJ", "rutaAndroidStudio", "rutaVSCode"];
var AJUSTES_POR_DEFECTO = {
  rutaIntelliJ: "",
  rutaAndroidStudio: "",
  rutaVSCode: "",
  mostrarOcultos: true,
  mostrarPreview: true,
  carpetaFoco: null
};
function buscarEn(dir, prefijo, exe) {
  try {
    return fs4.readdirSync(dir).filter((n) => n.startsWith(prefijo)).sort().reverse().map((n) => path3.join(dir, n, exe)).filter((r) => fs4.existsSync(r));
  } catch {
    return [];
  }
}
var primera = (lista) => lista.find((r) => fs4.existsSync(r)) ?? "";
function detectarProgramas() {
  const pf = process.env["ProgramFiles"] ?? "C:\\Program Files";
  const local = process.env["LOCALAPPDATA"] ?? "";
  const programasLocal = path3.join(local, "Programs");
  return {
    rutaIntelliJ: primera([
      ...buscarEn(path3.join(pf, "JetBrains"), "IntelliJ IDEA", path3.join("bin", "idea64.exe")),
      ...buscarEn(programasLocal, "IntelliJ IDEA", path3.join("bin", "idea64.exe"))
    ]),
    rutaAndroidStudio: primera([
      path3.join(pf, "Android", "Android Studio", "bin", "studio64.exe"),
      ...buscarEn(programasLocal, "Android Studio", path3.join("bin", "studio64.exe"))
    ]),
    rutaVSCode: primera([
      path3.join(programasLocal, "Microsoft VS Code", "Code.exe"),
      path3.join(pf, "Microsoft VS Code", "Code.exe")
    ])
  };
}
var AjustesTab = class extends import_obsidian5.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    new import_obsidian5.Setting(containerEl).setName("Detectar programas autom\xE1ticamente").setDesc("Busca IntelliJ IDEA, Android Studio y VS Code en las carpetas habituales de Windows.").addButton(
      (b) => b.setButtonText("Detectar").setCta().onClick(async () => {
        const encontrados = detectarProgramas();
        for (const [clave, valor] of Object.entries(encontrados)) {
          if (valor) this.plugin.ajustes[clave] = valor;
        }
        await this.plugin.guardarAjustes();
        this.display();
      })
    );
    this.campoRuta("IntelliJ IDEA", "Ruta a idea64.exe", "rutaIntelliJ");
    this.campoRuta("Android Studio", "Ruta a studio64.exe", "rutaAndroidStudio");
    this.campoRuta("VS Code", "Ruta a Code.exe", "rutaVSCode");
    new import_obsidian5.Setting(containerEl).setName("Mostrar archivos ocultos por defecto").setDesc("Archivos y carpetas que empiezan por punto, como .obsidian o .git.").addToggle(
      (t) => t.setValue(this.plugin.ajustes.mostrarOcultos).onChange(async (v) => {
        this.plugin.ajustes.mostrarOcultos = v;
        await this.plugin.guardarAjustes();
      })
    );
  }
  campoRuta(nombre, desc, clave) {
    new import_obsidian5.Setting(this.containerEl).setName(nombre).setDesc(desc + " (solo para este ordenador). Si la dejas vac\xEDa, la opci\xF3n no aparece en los men\xFAs.").addText(
      (t) => t.setPlaceholder("C:\\...\\programa.exe").setValue(this.plugin.ajustes[clave]).onChange(async (v) => {
        this.plugin.ajustes[clave] = v.trim().replace(/^"|"$/g, "");
        await this.plugin.guardarAjustes();
      })
    );
  }
};

// src/main.ts
var CLAVE_LOCAL = "foco-explorador-rutas";
var FocoExploradorPlugin = class extends import_obsidian6.Plugin {
  async onload() {
    await this.cargarAjustes();
    this.foco = new ModoFoco(this);
    this.foco.iniciar();
    this.registerView(VISTA_EXPLORADOR, (leaf) => new ExploradorView(leaf, this));
    this.addRibbonIcon("folder-search", "Abrir explorador avanzado", () => this.abrirExplorador(this.rutaBoveda()));
    this.addRibbonIcon("crosshair", "Modo foco (activar / salir)", () => {
      if (this.foco.carpeta) this.foco.desactivar();
      else new ElegirCarpetaModal(this.app, (c) => this.foco.activar(c.path)).open();
    });
    this.addCommand({
      id: "abrir-explorador",
      name: "Abrir explorador avanzado",
      callback: () => this.abrirExplorador(this.rutaBoveda())
    });
    this.addCommand({
      id: "activar-foco",
      name: "Activar modo foco (elegir carpeta)",
      callback: () => new ElegirCarpetaModal(this.app, (c) => this.foco.activar(c.path)).open()
    });
    this.addCommand({
      id: "salir-foco",
      name: "Salir del modo foco",
      checkCallback: (comprobando) => {
        if (!this.foco.carpeta) return false;
        if (!comprobando) this.foco.desactivar();
        return true;
      }
    });
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, archivo) => {
        if (!(archivo instanceof import_obsidian6.TFolder)) return;
        menu.addSeparator();
        this.opcionesCarpeta(menu, this.rutaAbsoluta(archivo.path), true);
      })
    );
    this.addSettingTab(new AjustesTab(this.app, this));
  }
  /**
   * Añade al menú las opciones para una carpeta (ruta ABSOLUTA del disco).
   * Se usa tanto en el explorador de Obsidian como en el explorador avanzado.
   */
  opcionesCarpeta(menu, rutaAbs, incluirExplorador) {
    const rel = this.rutaRelativa(rutaAbs);
    if (rel !== null && rel !== "/") {
      if (this.foco.carpeta === rel) {
        menu.addItem((i) => i.setTitle("Salir del modo foco").setIcon("x").onClick(() => this.foco.desactivar()));
      } else {
        menu.addItem((i) => i.setTitle("Modo foco en esta carpeta").setIcon("crosshair").onClick(() => this.foco.activar(rel)));
      }
    }
    if (incluirExplorador) {
      menu.addItem((i) => i.setTitle("Abrir en explorador avanzado").setIcon("folder-search").onClick(() => this.abrirExplorador(rutaAbs)));
    }
    menu.addItem((i) => i.setTitle("Abrir en el Explorador de Windows").setIcon("folder-open").onClick(() => abrirPredeterminada(rutaAbs)));
    const programas = [
      ["IntelliJ IDEA", this.ajustes.rutaIntelliJ, "code"],
      ["Android Studio", this.ajustes.rutaAndroidStudio, "smartphone"],
      ["VS Code", this.ajustes.rutaVSCode, "code-2"]
    ];
    for (const [nombre, exe, icono] of programas) {
      if (!exe) continue;
      menu.addItem((i) => i.setTitle(`Abrir en ${nombre}`).setIcon(icono).onClick(() => abrirConPrograma(exe, rutaAbs, nombre)));
    }
  }
  /** Abre (o reutiliza) una pestaña del explorador avanzado en la ruta indicada. */
  async abrirExplorador(rutaAbs) {
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.setViewState({ type: VISTA_EXPLORADOR, active: true, state: { ruta: rutaAbs } });
    this.app.workspace.revealLeaf(leaf);
  }
  /** Si el archivo es de la bóveda y Obsidian sabe abrirlo, lo abre en Obsidian; si no, con su programa de Windows. */
  async abrirArchivo(rutaAbs) {
    const rel = this.rutaRelativa(rutaAbs);
    const archivo = rel ? this.app.vault.getAbstractFileByPath(rel) : null;
    if (archivo instanceof import_obsidian6.TFile) {
      await this.app.workspace.getLeaf("tab").openFile(archivo);
    } else {
      await abrirPredeterminada(rutaAbs);
    }
  }
  // ───── Utilidades de rutas ─────
  // Obsidian usa rutas RELATIVAS con "/" ("Inglés/Tema13.md")
  // y Windows usa rutas ABSOLUTAS con "\" ("C:\Users\...\Inglés\Tema13.md").
  rutaBoveda() {
    const adaptador = this.app.vault.adapter;
    return adaptador instanceof import_obsidian6.FileSystemAdapter ? adaptador.getBasePath() : process.cwd();
  }
  rutaAbsoluta(rel) {
    return rel === "/" ? this.rutaBoveda() : path4.join(this.rutaBoveda(), ...rel.split("/"));
  }
  /** Devuelve la ruta relativa a la bóveda, o null si está fuera de ella. */
  rutaRelativa(abs) {
    const rel = path4.relative(this.rutaBoveda(), abs);
    if (rel.startsWith("..") || path4.isAbsolute(rel)) return null;
    return rel === "" ? "/" : rel.split(path4.sep).join("/");
  }
  // ───── Ajustes ─────
  // Hay dos "cajones":
  //  - data.json: está dentro de la bóveda y se sincroniza entre ordenadores (ajustes generales).
  //  - localStorage: se queda en ESTE ordenador (rutas de los programas).
  async cargarAjustes() {
    this.ajustes = Object.assign({}, AJUSTES_POR_DEFECTO, await this.loadData());
    const locales = this.app.loadLocalStorage(CLAVE_LOCAL);
    const detectadas = detectarProgramas();
    for (const clave of CLAVES_RUTAS) {
      const guardada = locales?.[clave] ?? this.ajustes[clave];
      if (locales && guardada === "") {
        this.ajustes[clave] = "";
      } else if (fs5.existsSync(guardada)) {
        this.ajustes[clave] = guardada;
      } else {
        this.ajustes[clave] = detectadas[clave] || guardada;
      }
    }
    await this.guardarAjustes();
  }
  async guardarAjustes() {
    const { rutaIntelliJ, rutaAndroidStudio, rutaVSCode, ...generales } = this.ajustes;
    this.app.saveLocalStorage(CLAVE_LOCAL, { rutaIntelliJ, rutaAndroidStudio, rutaVSCode });
    await this.saveData(generales);
  }
};
var ElegirCarpetaModal = class extends import_obsidian6.FuzzySuggestModal {
  constructor(app, alElegir) {
    super(app);
    this.alElegir = alElegir;
    this.setPlaceholder("\xBFEn qu\xE9 carpeta quieres centrarte?");
  }
  getItems() {
    return this.app.vault.getAllLoadedFiles().filter((f) => f instanceof import_obsidian6.TFolder && f.path !== "/");
  }
  getItemText(c) {
    return c.path;
  }
  onChooseItem(c) {
    this.alElegir(c);
  }
};
