// Compila el complemento y deja en la carpeta "instalar/" los 3 archivos
// que hay que copiar a Obsidian: main.js, manifest.json y styles.css.
import esbuild from "esbuild";
import { builtinModules } from "node:module";
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("instalar", { recursive: true });

await esbuild.build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  format: "cjs",
  target: "es2020",
  outfile: "instalar/main.js",
  // Estas librerías ya las trae Obsidian (o Node/Electron), así que no se empaquetan.
  external: ["obsidian", "electron", "@codemirror/*", ...builtinModules, ...builtinModules.map((m) => `node:${m}`)],
  logLevel: "info",
});

// manifest.json y styles.css no se compilan: solo se copian junto al main.js
copyFileSync("manifest.json", "instalar/manifest.json");
copyFileSync("styles.css", "instalar/styles.css");
console.log("Listo: copia la carpeta instalar/ a tu bóveda (lee el README).");
