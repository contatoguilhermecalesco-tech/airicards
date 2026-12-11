import { useAppSettings } from "@/lib/app-settings";

/**
 * Versão do app no código. O Admin (Tela de atualização) pode anunciar outra
 * versão sem mexer no código; use useAppVersion() para mostrar a versão atual.
 */
export const APP_VERSION = "4.3.0";

/** Versão atual: a definida no Admin, ou a do código. */
export function useAppVersion(): string {
  const v = useAppSettings().update_screen.version;
  return v || APP_VERSION;
}
