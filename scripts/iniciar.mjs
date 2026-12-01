// Uso: iniciar.bat — sobe o sistema e abre o navegador quando estiver pronto.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, "..");
const PORTA = process.env.PORT ?? "3000";
const ENDERECO = `http://localhost:${PORTA}`;

/** @returns {Promise<"livre" | "sga" | "outro">} */
async function quemUsaAPorta() {
  try {
    const resposta = await fetch(`${ENDERECO}/login`, { signal: AbortSignal.timeout(5000) });
    const pagina = await resposta.text();
    return pagina.includes("Sistema de Gestão Automotiva") ? "sga" : "outro";
  } catch (erro) {
    const codigo = erro.cause?.code ?? erro.cause?.errors?.[0]?.code;
    return codigo === "ECONNREFUSED" ? "livre" : "outro";
  }
}

function abrirNavegador() {
  if (process.env.SGA_NAO_ABRIR_NAVEGADOR || process.platform !== "win32") return;
  spawn("explorer.exe", [ENDERECO], { stdio: "ignore", detached: true }).unref();
}

async function principal() {
  if (!existsSync(path.join(RAIZ, ".next", "BUILD_ID"))) {
    throw new Error("O sistema ainda não foi instalado. Execute o instalar.bat primeiro.");
  }

  const situacao = await quemUsaAPorta();
  if (situacao === "sga") {
    console.log("O sistema já está aberto em outra janela. Abrindo o navegador...");
    abrirNavegador();
    return;
  }
  if (situacao === "outro") {
    throw new Error(`Outro programa está usando a porta ${PORTA}. Feche-o e tente de novo.`);
  }

  console.log("Iniciando o sistema...");
  const servidor = spawn(
    process.execPath,
    [
      "--disable-warning=ExperimentalWarning",
      path.join(RAIZ, "node_modules", "next", "dist", "bin", "next"),
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      PORTA,
    ],
    { cwd: RAIZ, stdio: ["ignore", "ignore", "inherit"] },
  );

  let encerrado = false;
  servidor.on("exit", (codigo) => {
    encerrado = true;
    process.exitCode = codigo ?? 0;
  });

  for (let i = 0; i < 120 && !encerrado; i++) {
    if ((await quemUsaAPorta()) === "sga") {
      console.log(`\nSistema pronto: ${ENDERECO}`);
      console.log("Deixe esta janela aberta enquanto usa o sistema. Para encerrar, feche-a.\n");
      abrirNavegador();
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  if (!encerrado) servidor.kill();
  throw new Error("O sistema não iniciou. Veja as mensagens acima.");
}

principal().catch((erro) => {
  console.error(`\nErro: ${erro.message}`);
  process.exitCode = 1;
});
