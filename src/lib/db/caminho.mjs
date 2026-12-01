// Compartilhado entre o sistema (Next) e os scripts de linha de comando.
import { homedir } from "node:os";
import path from "node:path";

/**
 * Pasta onde ficam os dados. Fica FORA da pasta do projeto de propósito: assim
 * dá para apagar ou baixar uma versão nova do sistema sem perder nada.
 * No Windows: C:\Users\<nome>\AppData\Local\SGA
 * @returns {string}
 */
export function pastaDeDados() {
  if (process.env.SGA_DATA_DIR) return path.resolve(process.env.SGA_DATA_DIR);
  if (process.platform === "win32") {
    return path.join(process.env.LOCALAPPDATA ?? path.join(homedir(), "AppData", "Local"), "SGA");
  }
  return path.join(homedir(), ".sga");
}

/** @returns {string} */
export function caminhoDoBanco() {
  return path.join(pastaDeDados(), "sga.db");
}
