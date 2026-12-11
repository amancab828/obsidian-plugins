// Ajustes del complemento: rutas de los programas y la carpeta en foco (para recordarla al reiniciar).
import { App, PluginSettingTab, Setting } from "obsidian";
import * as fs from "fs";
import * as path from "path";
import type FocoExploradorPlugin from "./main";

export interface Ajustes {
  rutaIntelliJ: string;
  rutaAndroidStudio: string;
  rutaVSCode: string;
  mostrarOcultos: boolean;
  mostrarPreview: boolean;
  carpetaFoco: string | null;
}

// Las rutas cambian de un ordenador a otro, así que se guardan aparte del resto (ver main.ts).
export const CLAVES_RUTAS = ["rutaIntelliJ", "rutaAndroidStudio", "rutaVSCode"] as const;
export type ClaveRuta = (typeof CLAVES_RUTAS)[number];
export type Rutas = Pick<Ajustes, ClaveRuta>;

export const AJUSTES_POR_DEFECTO: Ajustes = {
  rutaIntelliJ: "",
  rutaAndroidStudio: "",
  rutaVSCode: "",
  mostrarOcultos: true,
  mostrarPreview: true,
  carpetaFoco: null,
};

/** Busca dentro de `dir` subcarpetas que empiecen por `prefijo` y que contengan `exe`. */
function buscarEn(dir: string, prefijo: string, exe: string): string[] {
  try {
    return fs
      .readdirSync(dir)
      .filter((n) => n.startsWith(prefijo))
      .sort() // por orden alfabético, la versión más nueva queda al final
      .reverse()
      .map((n) => path.join(dir, n, exe))
      .filter((r) => fs.existsSync(r));
  } catch {
    return []; // la carpeta no existe: no pasa nada
  }
}

const primera = (lista: string[]) => lista.find((r) => fs.existsSync(r)) ?? "";

/** Intenta encontrar IntelliJ, Android Studio y VS Code en las rutas típicas de Windows. */
export function detectarProgramas(): Rutas {
  const pf = process.env["ProgramFiles"] ?? "C:\\Program Files";
  const local = process.env["LOCALAPPDATA"] ?? "";
  const programasLocal = path.join(local, "Programs");

  return {
    rutaIntelliJ: primera([
      ...buscarEn(path.join(pf, "JetBrains"), "IntelliJ IDEA", path.join("bin", "idea64.exe")),
      ...buscarEn(programasLocal, "IntelliJ IDEA", path.join("bin", "idea64.exe")),
    ]),
    rutaAndroidStudio: primera([
      path.join(pf, "Android", "Android Studio", "bin", "studio64.exe"),
      ...buscarEn(programasLocal, "Android Studio", path.join("bin", "studio64.exe")),
    ]),
    rutaVSCode: primera([
      path.join(programasLocal, "Microsoft VS Code", "Code.exe"),
      path.join(pf, "Microsoft VS Code", "Code.exe"),
    ]),
  };
}

export class AjustesTab extends PluginSettingTab {
  constructor(app: App, private plugin: FocoExploradorPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("Detectar programas automáticamente")
      .setDesc("Busca IntelliJ IDEA, Android Studio y VS Code en las carpetas habituales de Windows.")
      .addButton((b) =>
        b.setButtonText("Detectar").setCta().onClick(async () => {
          const encontrados = detectarProgramas();
          // Solo sobrescribe lo que haya encontrado
          for (const [clave, valor] of Object.entries(encontrados)) {
            if (valor) (this.plugin.ajustes as any)[clave] = valor;
          }
          await this.plugin.guardarAjustes();
          this.display(); // repinta la pantalla con las rutas nuevas
        })
      );

    this.campoRuta("IntelliJ IDEA", "Ruta a idea64.exe", "rutaIntelliJ");
    this.campoRuta("Android Studio", "Ruta a studio64.exe", "rutaAndroidStudio");
    this.campoRuta("VS Code", "Ruta a Code.exe", "rutaVSCode");

    new Setting(containerEl)
      .setName("Mostrar archivos ocultos por defecto")
      .setDesc("Archivos y carpetas que empiezan por punto, como .obsidian o .git.")
      .addToggle((t) =>
        t.setValue(this.plugin.ajustes.mostrarOcultos).onChange(async (v) => {
          this.plugin.ajustes.mostrarOcultos = v;
          await this.plugin.guardarAjustes();
        })
      );
  }

  private campoRuta(nombre: string, desc: string, clave: ClaveRuta) {
    new Setting(this.containerEl)
      .setName(nombre)
      .setDesc(desc + " (solo para este ordenador). Si la dejas vacía, la opción no aparece en los menús.")
      .addText((t) =>
        t
          .setPlaceholder("C:\\...\\programa.exe")
          .setValue(this.plugin.ajustes[clave])
          .onChange(async (v) => {
            this.plugin.ajustes[clave] = v.trim().replace(/^"|"$/g, ""); // quita comillas si las pegas
            await this.plugin.guardarAjustes();
          })
      );
  }
}
