# Foco y Explorador

Complemento de Obsidian (solo ordenador, no móvil) con tres funciones:

- **Modo foco**: clic derecho en una carpeta → *Modo foco en esta carpeta*. Solo se ve esa carpeta.
  Para salir, clic en **🎯 Foco** abajo a la derecha.
- **Explorador avanzado**: una pestaña para moverte por todo el disco (también archivos ocultos)
  y abrir carpetas en IntelliJ IDEA, Android Studio, VS Code o el Explorador de Windows.
- **Vista previa**: dentro del explorador, un clic en un archivo lo muestra a la derecha
  (código con colores, notas, imágenes).

## Cómo instalarlo en Obsidian

No necesitas compilar nada: los archivos ya están listos en la carpeta **`instalar/`**.

**1. Copia estos 3 archivos** de la carpeta `instalar/`:

| Archivo | Qué es |
| --- | --- |
| `main.js` | El complemento |
| `manifest.json` | Su nombre y versión |
| `styles.css` | Sus estilos |

**2. Pégalos aquí**, dentro de tu bóveda (crea las carpetas que falten):

```
TuBóveda/.obsidian/plugins/foco-explorador/
```

> La carpeta `.obsidian` está oculta. En el Explorador de Windows: **Ver → Mostrar → Elementos ocultos**.

**3. Actívalo en Obsidian:** *Ajustes → Complementos de la comunidad* → desactiva el *Modo restringido*
si está activo → pulsa el botón de recargar 🔄 → activa **Foco y Explorador**.

Si ya lo tenías instalado y solo lo estás actualizando: pega los archivos encima (Reemplazar) y en
Obsidian pulsa `Ctrl + P` → **Recargar la app sin guardar**.

## Cómo está organizado

```
foco-explorador/
├── instalar/        ← LO QUE VA A OBSIDIAN (se genera al compilar, no lo edites)
│   ├── main.js
│   ├── manifest.json
│   └── styles.css
│
├── src/             ← el código, en TypeScript
│   ├── main.ts        → punto de entrada: menús, comandos, botones
│   ├── foco.ts        → modo foco
│   ├── explorador.ts  → explorador avanzado
│   ├── preview.ts     → vista previa
│   ├── abrir.ts       → abrir en IntelliJ, Android Studio, VS Code...
│   ├── ajustes.ts     → pantalla de ajustes
│   └── electron.d.ts  → tipos de Electron
├── manifest.json    ← nombre y versión (aquí se edita)
├── styles.css       ← estilos (aquí se edita)
└── package.json, tsconfig.json, esbuild.config.mjs  ← configuración para compilar
```

## Si cambias el código

Obsidian solo entiende JavaScript, así que el TypeScript de `src/` hay que compilarlo.
Necesitas [Node.js](https://nodejs.org) instalado. Abre una terminal en esta carpeta y:

```
npm install        # solo la primera vez: descarga las herramientas
npm run build      # revisa el código y regenera la carpeta instalar/
```

Después copia otra vez los 3 archivos de `instalar/` a tu bóveda y recarga Obsidian.

Antes de subir cambios a GitHub, ejecuta siempre `npm run build`, para que `instalar/` vaya al día con el código.
