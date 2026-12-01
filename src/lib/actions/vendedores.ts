"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { empresaDoUsuarioAtual } from "@/lib/actions/empresa";
import { validarNovaConta } from "@/lib/conta";
import { consultarUm, executar, tentar } from "@/lib/db";
import { gerarHashSenha } from "@/lib/senha.mjs";
import type { PapelUsuario } from "@/types";

const PAPEIS_VALIDOS: PapelUsuario[] = ["admin", "vendedor"];

export interface VendedorFormState {
  error: string | null;
  success: boolean;
}

export async function criarVendedor(
  _prevState: VendedorFormState,
  formData: FormData,
): Promise<VendedorFormState> {
  const contexto = await empresaDoUsuarioAtual();
  if (!contexto.ok) return { error: contexto.error, success: false };

  if (contexto.papel !== "admin") {
    return { error: "Apenas administradores podem cadastrar vendedores.", success: false };
  }

  const conta = validarNovaConta(formData);
  if ("error" in conta) return { error: conta.error, success: false };
  const { nome, email, senha } = conta.data;

  const papel = String(formData.get("papel") ?? "vendedor");
  if (!PAPEIS_VALIDOS.includes(papel as PapelUsuario)) {
    return { error: "Papel inválido.", success: false };
  }

  if (consultarUm("select id from usuarios where email = :email", { email })) {
    return { error: "Esse e-mail já tem uma conta.", success: false };
  }

  const senhaHash = await gerarHashSenha(senha);
  const salvou = tentar(() =>
    executar(
      `insert into usuarios (id, empresa_id, nome, email, senha_hash, papel)
       values (:id, :empresaId, :nome, :email, :senhaHash, :papel)`,
      { id: randomUUID(), empresaId: contexto.empresaId, nome, email, senhaHash, papel },
    ),
  );

  if (!salvou) {
    return { error: "Não foi possível cadastrar o vendedor. Tente novamente.", success: false };
  }

  revalidatePath("/vendedores");
  return { error: null, success: true };
}

export async function atualizarVendedor(
  _prevState: VendedorFormState,
  formData: FormData,
): Promise<VendedorFormState> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Vendedor inválido.", success: false };

  const contexto = await empresaDoUsuarioAtual();
  if (!contexto.ok) return { error: contexto.error, success: false };

  if (contexto.papel !== "admin") {
    return { error: "Apenas administradores podem editar vendedores.", success: false };
  }
  if (id === contexto.usuarioId) {
    return { error: "Você não pode editar sua própria conta por aqui.", success: false };
  }

  const papel = String(formData.get("papel") ?? "");
  const ativo = formData.get("ativo") === "true";

  if (!PAPEIS_VALIDOS.includes(papel as PapelUsuario)) {
    return { error: "Papel inválido.", success: false };
  }

  const salvou = tentar(() =>
    executar(
      `update usuarios set papel = :papel, ativo = :ativo
       where id = :id and empresa_id = :empresaId`,
      { papel, ativo: ativo ? 1 : 0, id, empresaId: contexto.empresaId },
    ),
  );

  if (!salvou) {
    return { error: "Não foi possível atualizar o vendedor. Tente novamente.", success: false };
  }

  revalidatePath("/vendedores");
  return { error: null, success: true };
}
