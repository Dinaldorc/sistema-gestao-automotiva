"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { empresaDoUsuarioAtual } from "@/lib/actions/empresa";
import { executar, tentar } from "@/lib/db";

export interface ClienteFormState {
  error: string | null;
  success: boolean;
}

interface DadosCliente {
  nome: string;
  telefone: string | null;
  documento: string | null;
}

function parseClienteForm(formData: FormData): { data: DadosCliente } | { error: string } {
  const nome = String(formData.get("nome") ?? "").trim();
  const telefone = String(formData.get("telefone") ?? "").trim();
  const documento = String(formData.get("documento") ?? "").trim();

  if (!nome) {
    return { error: "Nome é obrigatório." };
  }

  return {
    data: {
      nome,
      telefone: telefone || null,
      documento: documento || null,
    },
  };
}

export async function criarCliente(
  _prevState: ClienteFormState,
  formData: FormData,
): Promise<ClienteFormState> {
  const contexto = await empresaDoUsuarioAtual();
  if (!contexto.ok) return { error: contexto.error, success: false };

  const parsed = parseClienteForm(formData);
  if ("error" in parsed) return { error: parsed.error, success: false };

  const salvou = tentar(() =>
    executar(
      `insert into clientes (id, empresa_id, nome, telefone, documento)
       values (:id, :empresa_id, :nome, :telefone, :documento)`,
      { id: randomUUID(), empresa_id: contexto.empresaId, ...parsed.data },
    ),
  );

  if (!salvou) {
    return { error: "Não foi possível salvar o cliente. Tente novamente.", success: false };
  }

  revalidatePath("/clientes");
  return { error: null, success: true };
}

export async function atualizarCliente(
  _prevState: ClienteFormState,
  formData: FormData,
): Promise<ClienteFormState> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Cliente inválido.", success: false };

  const contexto = await empresaDoUsuarioAtual();
  if (!contexto.ok) return { error: contexto.error, success: false };

  const parsed = parseClienteForm(formData);
  if ("error" in parsed) return { error: parsed.error, success: false };

  const salvou = tentar(() =>
    executar(
      `update clientes
       set nome = :nome,
           telefone = :telefone,
           documento = :documento
       where id = :id and empresa_id = :empresa_id`,
      { id, empresa_id: contexto.empresaId, ...parsed.data },
    ),
  );

  if (!salvou) {
    return { error: "Não foi possível atualizar o cliente. Tente novamente.", success: false };
  }

  revalidatePath("/clientes");
  revalidatePath("/vendas");
  revalidatePath("/");
  return { error: null, success: true };
}

export async function excluirCliente(id: string): Promise<{ error: string | null }> {
  const contexto = await empresaDoUsuarioAtual();
  if (!contexto.ok) return { error: contexto.error };

  const excluiu = tentar(() =>
    executar("delete from clientes where id = :id and empresa_id = :empresaId", {
      id,
      empresaId: contexto.empresaId,
    }),
  );

  if (!excluiu) {
    return { error: "Não foi possível excluir o cliente. Ele pode já estar vinculado a uma venda." };
  }

  revalidatePath("/clientes");
  return { error: null };
}
