"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { empresaDoUsuarioAtual } from "@/lib/actions/empresa";
import { validarNovaConta } from "@/lib/conta";
import { consultarUm, executar, tentar, transacao } from "@/lib/db";
import { EMPRESA_PADRAO_ID } from "@/lib/db/migrations";
import { conferirSenha, gerarHashSenha, TAMANHO_MINIMO_SENHA } from "@/lib/senha.mjs";
import { encerrarSessao, existeAlgumaConta, iniciarSessao } from "@/lib/sessao";

const CADASTRO_FECHADO =
  "O cadastro já foi feito. Peça ao administrador para criar a sua conta em Vendedores.";

export async function entrar(formData: FormData): Promise<{ error: string }> {
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");

  const usuario = consultarUm<{ id: string; senha_hash: string; ativo: number }>(
    "select id, senha_hash, ativo from usuarios where email = :email",
    { email },
  );
  const senhaCorreta = await conferirSenha(senha, usuario?.senha_hash ?? null);
  if (!usuario || !senhaCorreta) return { error: "E-mail ou senha inválidos." };
  if (usuario.ativo !== 1) {
    return { error: "Sua conta foi desativada. Fale com o administrador da sua revendedora." };
  }

  await encerrarSessao();
  await iniciarSessao(usuario.id);
  redirect("/");
}

/** Só funciona no banco vazio: a primeira conta é a do administrador. */
export async function criarPrimeiraConta(formData: FormData): Promise<{ error: string }> {
  if (existeAlgumaConta()) return { error: CADASTRO_FECHADO };

  const conta = validarNovaConta(formData);
  if ("error" in conta) return { error: conta.error };

  const id = randomUUID();
  const senhaHash = await gerarHashSenha(conta.data.senha);

  // Confere de novo dentro da transação: o cálculo do hash acima demora e outro
  // envio do formulário pode ter criado a conta nesse meio-tempo.
  let cadastroFechado = false;
  const salvou = tentar(() =>
    transacao(() => {
      cadastroFechado = existeAlgumaConta();
      if (cadastroFechado) return;
      executar(
        `insert into usuarios (id, empresa_id, nome, email, senha_hash, papel)
         values (:id, :empresaId, :nome, :email, :senhaHash, 'admin')`,
        {
          id,
          empresaId: EMPRESA_PADRAO_ID,
          nome: conta.data.nome,
          email: conta.data.email,
          senhaHash,
        },
      );
    }),
  );
  if (cadastroFechado) return { error: CADASTRO_FECHADO };
  if (!salvou) return { error: "Não foi possível criar a conta. Tente novamente." };

  await iniciarSessao(id);
  redirect("/");
}

export async function sair(): Promise<void> {
  await encerrarSessao();
  redirect("/login");
}

// Recebe FormData, e não a senha direto, porque o "next dev" escreve os
// parâmetros das actions no terminal (FormData aparece só como {}).
export async function trocarMinhaSenha(formData: FormData): Promise<{ error: string | null }> {
  const contexto = await empresaDoUsuarioAtual();
  if (!contexto.ok) return { error: contexto.error };

  const senha = String(formData.get("senha") ?? "");
  if (senha.length < TAMANHO_MINIMO_SENHA) {
    return { error: `A senha precisa ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.` };
  }

  const senhaHash = await gerarHashSenha(senha);
  const salvou = tentar(() =>
    transacao(() => {
      executar("update usuarios set senha_hash = :senhaHash where id = :id", {
        senhaHash,
        id: contexto.usuarioId,
      });
      // Derruba qualquer sessão aberta com a senha antiga.
      executar("delete from sessoes where usuario_id = :id", { id: contexto.usuarioId });
    }),
  );
  if (!salvou) return { error: "Não foi possível trocar a senha. Tente novamente." };

  await iniciarSessao(contexto.usuarioId);
  return { error: null };
}
