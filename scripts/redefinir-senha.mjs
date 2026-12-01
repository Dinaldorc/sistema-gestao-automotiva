// Uso: npm run redefinir-senha
// Para quando alguém esquece a senha (o sistema local não envia e-mail).
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { DatabaseSync } from "node:sqlite";
import { caminhoDoBanco } from "../src/lib/db/caminho.mjs";
import { gerarHashSenha, TAMANHO_MINIMO_SENHA } from "../src/lib/senha.mjs";

async function principal() {
  if (!existsSync(caminhoDoBanco())) {
    throw new Error("Nenhum banco encontrado. Abra o sistema e crie a primeira conta.");
  }

  const banco = new DatabaseSync(caminhoDoBanco());
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    banco.exec("pragma foreign_keys = on; pragma busy_timeout = 5000;");
    const usuarios = banco.prepare("select nome, email, ativo from usuarios order by nome").all();
    if (usuarios.length === 0) throw new Error("Ainda não existe nenhuma conta.");

    console.log("\nContas cadastradas:");
    for (const u of usuarios) {
      console.log(`  - ${u.email} (${u.nome})${u.ativo ? "" : " [inativa]"}`);
    }

    const email = (await terminal.question("\nE-mail da conta: ")).trim();
    const usuario = banco.prepare("select id, nome from usuarios where email = ?").get(email);
    if (!usuario) throw new Error("Não existe conta com esse e-mail.");

    const senha = await terminal.question(
      `Nova senha para ${usuario.nome} (aparece na tela; mínimo ${TAMANHO_MINIMO_SENHA} caracteres): `,
    );
    if (senha.length < TAMANHO_MINIMO_SENHA) {
      throw new Error(`A senha precisa ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`);
    }

    const hash = await gerarHashSenha(senha);
    banco.exec("begin immediate");
    banco.prepare("update usuarios set senha_hash = ? where id = ?").run(hash, usuario.id);
    banco.prepare("delete from sessoes where usuario_id = ?").run(usuario.id);
    banco.exec("commit");
    console.log("\nSenha redefinida. Já pode entrar com a nova senha.");
  } finally {
    terminal.close();
    banco.close();
  }
}

principal().catch((erro) => {
  console.error(`\nErro: ${erro.message}`);
  process.exitCode = 1;
});
