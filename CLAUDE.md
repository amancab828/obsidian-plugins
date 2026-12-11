# CLAUDE.md — Complementos de Obsidian de Antonio

Repositorio con los complementos (plugins) de Obsidian que Antonio hace para uso personal.
Antonio es estudiante de 2º de DAM: prioriza que entienda el código, no solo que funcione.

## Cómo trabajar con Antonio

- Habla en español de España, cercano y sencillo. Explica los conceptos antes de usar tecnicismos.
- Antes de un cambio grande o un complemento nuevo: **propón un plan corto y espera su aprobación**.
- Código claro y comentado en español, sin patrones ni abstracciones que no aporten nada.
- No digas que algo funciona si no lo has probado. Si puedes, pruébalo en su Obsidian real.

## Estructura del repositorio

```
obsidian-plugins/
├── CLAUDE.md, README.md (tabla con todos los complementos), .gitignore
└── <id-del-complemento>/          ← una carpeta por complemento, nombre = id del manifest
    ├── instalar/                  ← SALIDA del build: main.js + manifest.json + styles.css
    │                                (SÍ se sube a GitHub, para instalar sin compilar)
    ├── src/                       ← TypeScript; main.ts = punto de entrada
    ├── manifest.json, styles.css  ← originales (se editan aquí; el build los copia a instalar/)
    ├── package.json, tsconfig.json, esbuild.config.mjs
    └── README.md                  ← empieza explicando QUÉ copiar y DÓNDE pegarlo
```

Convenciones:

- Nombres de variables, funciones, archivos y comentarios en **español** (`carpetaFoco`, `abrirExplorador`).
- Un archivo por responsabilidad en `src/` (ej.: `foco.ts`, `explorador.ts`, `ajustes.ts`).
- Clases CSS con un prefijo propio del complemento (Foco y Explorador usa `fe-`) para no chocar con Obsidian.
- Al añadir una función, sube la versión en `manifest.json` y `package.json` (semver: 1.1.0 → 1.2.0).
- Al crear un complemento nuevo, añádelo a la tabla del `README.md` raíz.
- `node_modules/`, `data.json`, `diagnostico.json` y `.obsidian/` están en `.gitignore`.

## Compilar y probar

```
cd <complemento>
npm install        # solo la primera vez
npm run build      # tsc --noEmit (tipos) + esbuild → instalar/
```

- `esbuild.config.mjs`: formato `cjs`, `external` = obsidian, electron, @codemirror/* y los módulos
  de Node. Después copia `manifest.json` y `styles.css` a `instalar/`. Copia esta config para un complemento nuevo.
- `tsconfig.json`: `strict`, `lib: DOM + ES2020`, `types: ["node"]`.
- Electron no trae tipos en el paquete `obsidian`: hay un `src/electron.d.ts` mínimo con solo lo que se usa.
- **Probar de verdad**: copiar los 3 archivos de `instalar/` a
  `C:\Users\elgat\Documentoos\2DAM\.obsidian\plugins\<id>\` (su bóveda de apuntes) y en Obsidian
  `Ctrl+P` → **Recargar la app sin guardar**. `Ctrl+R` NO recarga los complementos.
- Todos los complementos son `isDesktopOnly: true` y se usan en **Windows**.

## Lecciones aprendidas (no repetir)

- **CSS: un espacio en un selector es el combinador "descendiente"**. El modo foco ocultaba TODO
  porque el selector estaba partido en líneas con comentarios. Construye los selectores dinámicos
  sin espacios ni saltos entre sus partes.
- Para probar CSS, reproduce el DOM real. Si hace falta verlo, un comando temporal que vuelque
  `document.querySelector(...).outerHTML` a un archivo funciona (la consola de Obsidian bloquea pegar código).
- Explorador de archivos de Obsidian (v1.15): cada fila es
  `.tree-item > .tree-item-self[data-path="Carpeta/sub"]` + `.tree-item-children`. No hay
  `.mod-root` visible. `view.fileItems[ruta]` es API interna: úsala siempre dentro de `try`.
- `shell.trashItem` de Electron **falla dentro de Obsidian en Windows** ("Failed to create
  FileOperation instance"). Plan B: PowerShell con `Microsoft.VisualBasic.FileIO.FileSystem`
  y `SendToRecycleBin` (pasa la ruta en una variable de entorno, no concatenada).
- Imágenes fuera de la bóveda: `Platform.resourcePathPrefix + ruta.replace(/\\/g, "/")`.
- Renderizar markdown o código con colores: `MarkdownRenderer.render(app, md, el, ruta, componente)`,
  con un `Component` hijo de la vista que se descarga (`removeChild`) antes de pintar otra cosa.
- Abrir programas externos: `spawn(exe, [carpeta], { detached: true, stdio: "ignore" }).unref()`.
  Los `.bat`/`.cmd` necesitan `shell: true`.
- `moment` importado de `obsidian` da error de tipos al llamarlo; para fechas usa
  `new Date(ms).toLocaleString("es-ES", …)`.
- Los ajustes se guardan con `saveData`/`loadData` en `data.json` (uno por bóveda: no va en `instalar/`).
- Lo que depende del ordenador (rutas de programas) va en `app.saveLocalStorage`/`loadLocalStorage`,
  NO en `data.json`, porque ese archivo viaja con la bóveda a los demás ordenadores.

## Complementos

| Carpeta | Versión | Qué hace |
| --- | --- | --- |
| `foco-explorador` | 1.1.1 | Modo foco por carpeta (CSS dinámico); explorador avanzado (ItemView + `fs`) con vista previa, papelera y apertura en IntelliJ / Android Studio / VS Code (rutas autodetectadas) |
