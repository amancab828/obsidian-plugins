// Funciones para abrir cosas FUERA de Obsidian: IntelliJ, Android Studio,
// VS Code, el Explorador de Windows o la app predeterminada de un archivo.
import { execFile, spawn } from "child_process";
import * as fs from "fs";
import { Notice } from "obsidian";
import { shell } from "electron";

/** Lanza un programa (p. ej. idea64.exe) pasándole una carpeta como argumento. */
export function abrirConPrograma(exe: string, carpeta: string, nombre: string): void {
  if (!exe) {
    new Notice(`Configura la ruta de ${nombre} en los ajustes del complemento.`);
    return;
  }
  if (!fs.existsSync(exe)) {
    new Notice(`No encuentro ${nombre} en:\n${exe}\nRevisa la ruta en los ajustes.`);
    return;
  }
  try {
    // Los .bat/.cmd (p. ej. los scripts de JetBrains Toolbox) necesitan ejecutarse con la consola.
    const esScript = /\.(bat|cmd)$/i.test(exe);
    const hijo = esScript
      ? spawn(`"${exe}"`, [`"${carpeta}"`], { detached: true, stdio: "ignore", shell: true })
      : spawn(exe, [carpeta], { detached: true, stdio: "ignore" });
    hijo.on("error", (err) => new Notice(`Error al abrir ${nombre}: ${err.message}`));
    // unref() = "Obsidian, no esperes a que este programa se cierre".
    hijo.unref();
    new Notice(`Abriendo en ${nombre}…`);
  } catch (err) {
    new Notice(`Error al abrir ${nombre}: ${(err as Error).message}`);
  }
}

/** Abre el Explorador de Windows con el elemento seleccionado. */
export function mostrarEnExplorador(ruta: string): void {
  shell.showItemInFolder(ruta);
}

/** Manda un archivo o carpeta a la Papelera de Windows (se puede recuperar desde allí). */
export async function moverAPapelera(ruta: string): Promise<boolean> {
  try {
    try {
      await shell.trashItem(ruta);
    } catch {
      // Dentro de Obsidian, trashItem a veces falla en Windows.
      // Plan B: pedirle a PowerShell que use la papelera de Windows.
      await papeleraConPowerShell(ruta);
    }
    new Notice("Movido a la papelera");
    return true;
  } catch (err) {
    new Notice(`No se pudo mover a la papelera: ${(err as Error).message}`);
    return false;
  }
}

function papeleraConPowerShell(ruta: string): Promise<void> {
  // La ruta va en una variable de entorno, no pegada al comando,
  // para que comillas o espacios en el nombre no rompan nada.
  const comando =
    "Add-Type -AssemblyName Microsoft.VisualBasic; " +
    "$r = $env:FE_RUTA; " +
    "if (Test-Path -LiteralPath $r -PathType Container) " +
    "{ [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($r, 'OnlyErrorDialogs', 'SendToRecycleBin') } " +
    "else { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($r, 'OnlyErrorDialogs', 'SendToRecycleBin') }";
  return new Promise((resolve, reject) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", comando],
      { env: { ...process.env, FE_RUTA: ruta }, windowsHide: true },
      (err, _salida, errores) => (err ? reject(new Error(errores || err.message)) : resolve())
    );
  });
}

/** Abre un archivo con el programa que Windows tenga asociado (como hacer doble clic). */
export async function abrirPredeterminada(ruta: string): Promise<void> {
  const error = await shell.openPath(ruta);
  if (error) new Notice(`No se pudo abrir: ${error}`);
}
