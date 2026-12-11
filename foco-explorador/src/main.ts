// PUNTO DE ENTRADA DEL COMPLEMENTO
// Obsidian crea esta clase y llama a onload() cuando activas el complemento.
// Aquí solo "enchufamos" las piezas: el modo foco, el explorador, los menús y los ajustes.
import { App, FileSystemAdapter, FuzzySuggestModal, Menu, Plugin, TAbstractFile, TFile, TFolder } from "obsidian";
import * as fs from "fs";
import * as path from "path";
import { ModoFoco } from "./foco";
import { ExploradorView, VISTA_EXPLORADOR } from "./explorador";
import { Ajustes, AjustesTab, AJUSTES_POR_DEFECTO, CLAVES_RUTAS, detectarProgramas, Rutas } from "./ajustes";
import { abrirConPrograma, abrirPredeterminada } from "./abrir";

// Nombre con el que guardamos las rutas en el almacenamiento local de este ordenador
const CLAVE_LOCAL = "foco-explorador-rutas";

export default class FocoExploradorPlugin extends Plugin {
  ajustes!: Ajustes;
  foco!: ModoFoco;

  async onload(): Promise<void> {
    await this.cargarAjustes();

    // 1) Modo foco
    this.foco = new ModoFoco(this);
    this.foco.iniciar();

    // 2) Explorador avanzado (una pestaña nueva)
    this.registerView(VISTA_EXPLORADOR, (leaf) => new ExploradorView(leaf, this));

    // Botones en la barra lateral izquierda (ribbon)
    this.addRibbonIcon("folder-search", "Abrir explorador avanzado", () => this.abrirExplorador(this.rutaBoveda()));
    this.addRibbonIcon("crosshair", "Modo foco (activar / salir)", () => {
      if (this.foco.carpeta) this.foco.desactivar();
      else new ElegirCarpetaModal(this.app, (c) => this.foco.activar(c.path)).open();
    });

    // Comandos para la paleta (Ctrl+P); además les puedes asignar atajos de teclado
    this.addCommand({
      id: "abrir-explorador",
      name: "Abrir explorador avanzado",
      callback: () => this.abrirExplorador(this.rutaBoveda()),
    });
    this.addCommand({
      id: "activar-foco",
      name: "Activar modo foco (elegir carpeta)",
      callback: () => new ElegirCarpetaModal(this.app, (c) => this.foco.activar(c.path)).open(),
    });
    this.addCommand({
      id: "salir-foco",
      name: "Salir del modo foco",
      checkCallback: (comprobando) => {
        if (!this.foco.carpeta) return false; // solo aparece si estás en foco
        if (!comprobando) this.foco.desactivar();
        return true;
      },
    });

    // 3) Clic derecho sobre una carpeta en el explorador normal de Obsidian
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu: Menu, archivo: TAbstractFile) => {
        if (!(archivo instanceof TFolder)) return;
        menu.addSeparator();
        this.opcionesCarpeta(menu, this.rutaAbsoluta(archivo.path), true);
      })
    );

    // 4) Pantalla de ajustes
    this.addSettingTab(new AjustesTab(this.app, this));
  }

  /**
   * Añade al menú las opciones para una carpeta (ruta ABSOLUTA del disco).
   * Se usa tanto en el explorador de Obsidian como en el explorador avanzado.
   */
  opcionesCarpeta(menu: Menu, rutaAbs: string, incluirExplorador: boolean): void {
    // Modo foco: solo tiene sentido para carpetas que están dentro de la bóveda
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

    // Solo aparecen los programas que tengas configurados
    const programas: [string, string, string][] = [
      ["IntelliJ IDEA", this.ajustes.rutaIntelliJ, "code"],
      ["Android Studio", this.ajustes.rutaAndroidStudio, "smartphone"],
      ["VS Code", this.ajustes.rutaVSCode, "code-2"],
    ];
    for (const [nombre, exe, icono] of programas) {
      if (!exe) continue;
      menu.addItem((i) => i.setTitle(`Abrir en ${nombre}`).setIcon(icono).onClick(() => abrirConPrograma(exe, rutaAbs, nombre)));
    }
  }

  /** Abre (o reutiliza) una pestaña del explorador avanzado en la ruta indicada. */
  async abrirExplorador(rutaAbs: string): Promise<void> {
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.setViewState({ type: VISTA_EXPLORADOR, active: true, state: { ruta: rutaAbs } });
    this.app.workspace.revealLeaf(leaf);
  }

  /** Si el archivo es de la bóveda y Obsidian sabe abrirlo, lo abre en Obsidian; si no, con su programa de Windows. */
  async abrirArchivo(rutaAbs: string): Promise<void> {
    const rel = this.rutaRelativa(rutaAbs);
    const archivo = rel ? this.app.vault.getAbstractFileByPath(rel) : null;
    if (archivo instanceof TFile) {
      await this.app.workspace.getLeaf("tab").openFile(archivo);
    } else {
      await abrirPredeterminada(rutaAbs);
    }
  }

  // ───── Utilidades de rutas ─────
  // Obsidian usa rutas RELATIVAS con "/" ("Inglés/Tema13.md")
  // y Windows usa rutas ABSOLUTAS con "\" ("C:\Users\...\Inglés\Tema13.md").

  rutaBoveda(): string {
    const adaptador = this.app.vault.adapter;
    return adaptador instanceof FileSystemAdapter ? adaptador.getBasePath() : process.cwd();
  }

  rutaAbsoluta(rel: string): string {
    return rel === "/" ? this.rutaBoveda() : path.join(this.rutaBoveda(), ...rel.split("/"));
  }

  /** Devuelve la ruta relativa a la bóveda, o null si está fuera de ella. */
  rutaRelativa(abs: string): string | null {
    const rel = path.relative(this.rutaBoveda(), abs);
    if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
    return rel === "" ? "/" : rel.split(path.sep).join("/");
  }

  // ───── Ajustes ─────
  // Hay dos "cajones":
  //  - data.json: está dentro de la bóveda y se sincroniza entre ordenadores (ajustes generales).
  //  - localStorage: se queda en ESTE ordenador (rutas de los programas).

  async cargarAjustes(): Promise<void> {
    this.ajustes = Object.assign({}, AJUSTES_POR_DEFECTO, await this.loadData());

    // null = este ordenador todavía no ha guardado sus rutas
    const locales: Partial<Rutas> | null = this.app.loadLocalStorage(CLAVE_LOCAL);
    const detectadas = detectarProgramas();

    for (const clave of CLAVES_RUTAS) {
      // Lo guardado en este ordenador manda sobre lo que venga de data.json (versión 1.1.0 o anterior)
      const guardada = locales?.[clave] ?? this.ajustes[clave];
      if (locales && guardada === "") {
        this.ajustes[clave] = ""; // la dejaste vacía a propósito: se respeta
      } else if (fs.existsSync(guardada)) {
        this.ajustes[clave] = guardada;
      } else {
        // No existe aquí (viene de otro ordenador o el programa se actualizó): usamos la detectada
        this.ajustes[clave] = detectadas[clave] || guardada;
      }
    }
    await this.guardarAjustes();
  }

  async guardarAjustes(): Promise<void> {
    const { rutaIntelliJ, rutaAndroidStudio, rutaVSCode, ...generales } = this.ajustes;
    this.app.saveLocalStorage(CLAVE_LOCAL, { rutaIntelliJ, rutaAndroidStudio, rutaVSCode }); // solo este PC
    await this.saveData(generales); // se sincroniza con la bóveda
  }
}

/** Ventanita con buscador para elegir una carpeta (como el Ctrl+O de Obsidian). */
class ElegirCarpetaModal extends FuzzySuggestModal<TFolder> {
  constructor(app: App, private alElegir: (c: TFolder) => void) {
    super(app);
    this.setPlaceholder("¿En qué carpeta quieres centrarte?");
  }
  getItems(): TFolder[] {
    return this.app.vault.getAllLoadedFiles().filter((f): f is TFolder => f instanceof TFolder && f.path !== "/");
  }
  getItemText(c: TFolder): string {
    return c.path;
  }
  onChooseItem(c: TFolder): void {
    this.alElegir(c);
  }
}
