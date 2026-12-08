// Tipos mínimos de Electron (Obsidian lo trae, pero sus tipos no vienen en el paquete).
declare module "electron" {
  export const shell: {
    openPath(ruta: string): Promise<string>;
    showItemInFolder(ruta: string): void;
    trashItem(ruta: string): Promise<void>;
  };
}
