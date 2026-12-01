import { mkdirSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { caminhoDoBanco, pastaDeDados } from "@/lib/db/caminho.mjs";
import { MIGRATIONS } from "@/lib/db/migrations";

type Parametros = Record<string, SQLInputValue>;

// Em desenvolvimento o Next recarrega os módulos a cada alteração; guardar a
// conexão no globalThis evita abrir o arquivo de novo toda vez.
const cacheGlobal = globalThis as typeof globalThis & { sgaBanco?: DatabaseSync };

function migrar(banco: DatabaseSync) {
  banco.exec("begin immediate");
  try {
    const { user_version: versao } = banco.prepare("pragma user_version").get() as {
      user_version: number;
    };
    if (versao > MIGRATIONS.length) {
      throw new Error(
        "O banco de dados foi criado por uma versão mais nova do sistema. Baixe a versão mais recente.",
      );
    }
    for (const sql of MIGRATIONS.slice(versao)) banco.exec(sql);
    banco.exec(`pragma user_version = ${MIGRATIONS.length}`);
    banco.exec("commit");
  } catch (erro) {
    banco.exec("rollback");
    throw erro;
  }
}

// Só abre no primeiro uso: assim o "next build" não cria banco nenhum.
function obterBanco(): DatabaseSync {
  if (cacheGlobal.sgaBanco) return cacheGlobal.sgaBanco;

  mkdirSync(pastaDeDados(), { recursive: true });
  const banco = new DatabaseSync(caminhoDoBanco());
  try {
    banco.exec("pragma foreign_keys = on; pragma busy_timeout = 5000;");
    migrar(banco);
  } catch (erro) {
    banco.close();
    throw erro;
  }
  cacheGlobal.sgaBanco = banco;
  return banco;
}

export function consultar<T>(sql: string, parametros: Parametros = {}): T[] {
  return obterBanco().prepare(sql).all(parametros) as T[];
}

export function consultarUm<T>(sql: string, parametros: Parametros = {}): T | null {
  return (obterBanco().prepare(sql).get(parametros) as T | undefined) ?? null;
}

export function executar(sql: string, parametros: Parametros = {}): void {
  obterBanco().prepare(sql).run(parametros);
}

/** Executa e devolve false se o banco recusar (ex.: registro ainda vinculado a outro). */
export function tentar(operacao: () => void): boolean {
  try {
    operacao();
    return true;
  } catch (erro) {
    console.error("[banco]", erro);
    return false;
  }
}

/**
 * Ou grava tudo, ou não grava nada. A função precisa ser síncrona (nada de
 * async): a conexão é única, e um await no meio deixaria outra requisição
 * entrar na mesma transação.
 */
export function transacao<T>(operacao: () => T): T {
  const banco = obterBanco();
  banco.exec("begin immediate");
  try {
    const resultado = operacao();
    banco.exec("commit");
    return resultado;
  } catch (erro) {
    try {
      banco.exec("rollback");
    } catch {
      // Em alguns erros (ex.: disco cheio) o próprio SQLite já desfez a transação.
    }
    throw erro;
  }
}

/** O SQLite não tem numeric(12, 2): arredonda para centavos antes de gravar. */
export function emCentavos(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}
