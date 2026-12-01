// Uso: backup.bat [pasta de destino]
// Pode rodar com o sistema aberto: o VACUUM INTO gera uma cópia consistente,
// o que copiar o arquivo no Explorer não garante.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { caminhoDoBanco } from "../src/lib/db/caminho.mjs";

function dataEHora() {
  const d = new Date();
  const n = (valor) => String(valor).padStart(2, "0");
  return (
    `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}` +
    `_${n(d.getHours())}-${n(d.getMinutes())}-${n(d.getSeconds())}`
  );
}

function copiar(destino) {
  const banco = new DatabaseSync(caminhoDoBanco());
  try {
    banco.exec("pragma busy_timeout = 5000");
    banco.prepare("vacuum into ?").run(destino);
  } finally {
    banco.close();
  }
}

function conferir(destino) {
  const copia = new DatabaseSync(destino, { readOnly: true });
  try {
    const { integrity_check: resultado } = copia.prepare("pragma integrity_check").get();
    if (resultado !== "ok") throw new Error("A cópia saiu com defeito. Tente de novo.");
  } finally {
    copia.close();
  }
}

try {
  if (!existsSync(caminhoDoBanco())) {
    throw new Error("Ainda não há dados para copiar. Abra o sistema e crie a primeira conta.");
  }

  const pasta = path.resolve(process.argv[2] ?? path.join(homedir(), "SGA-Backups"));
  mkdirSync(pasta, { recursive: true });
  const destino = path.join(pasta, `sga-${dataEHora()}.db`);
  if (existsSync(destino)) throw new Error("Já existe um backup deste segundo. Tente de novo.");

  try {
    copiar(destino);
    conferir(destino);
  } catch (erro) {
    rmSync(destino, { force: true });
    throw erro;
  }

  console.log(`\nBackup criado e conferido:\n  ${destino}`);
  console.log("\nCopie esse arquivo para um pendrive ou para o Google Drive.");
  console.log("Se ele ficar só neste computador, um defeito no computador leva tudo junto.");

  if (process.platform === "win32" && !process.env.SGA_NAO_ABRIR_NAVEGADOR) {
    spawn("explorer.exe", [pasta], { stdio: "ignore", detached: true }).unref();
  }
} catch (erro) {
  console.error(`\nErro ao fazer o backup: ${erro.message}`);
  process.exitCode = 1;
}
