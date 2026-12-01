"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { empresaDoUsuarioAtual } from "@/lib/actions/empresa";
import { consultarUm, emCentavos, executar, tentar } from "@/lib/db";

export interface CustoFormState {
  error: string | null;
  success: boolean;
}

export async function adicionarCusto(
  _prevState: CustoFormState,
  formData: FormData,
): Promise<CustoFormState> {
  const contexto = await empresaDoUsuarioAtual();
  if (!contexto.ok) return { error: contexto.error, success: false };

  const veiculoId = String(formData.get("veiculo_id") ?? "").trim();
  const descricao = String(formData.get("descricao") ?? "").trim();
  const valor = Number(formData.get("valor"));
  const data = String(formData.get("data") ?? "").trim();

  if (!veiculoId) return { error: "Veículo inválido.", success: false };
  if (!descricao) return { error: "Descrição é obrigatória.", success: false };
  if (!Number.isFinite(valor) || valor <= 0) return { error: "Valor inválido.", success: false };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(Date.parse(data))) {
    return { error: "Data inválida.", success: false };
  }

  const veiculo = consultarUm(
    "select id from veiculos where id = :veiculoId and empresa_id = :empresaId",
    { veiculoId, empresaId: contexto.empresaId },
  );
  if (!veiculo) return { error: "Veículo não encontrado.", success: false };

  const salvou = tentar(() =>
    executar(
      `insert into custos_veiculo (id, empresa_id, veiculo_id, descricao, valor, data)
       values (:id, :empresaId, :veiculoId, :descricao, :valor, :data)`,
      {
        id: randomUUID(),
        empresaId: contexto.empresaId,
        veiculoId,
        descricao,
        valor: emCentavos(valor),
        data,
      },
    ),
  );

  if (!salvou) {
    return { error: "Não foi possível salvar o custo. Tente novamente.", success: false };
  }

  revalidatePath("/veiculos");
  return { error: null, success: true };
}

export async function excluirCusto(id: string): Promise<{ error: string | null }> {
  const contexto = await empresaDoUsuarioAtual();
  if (!contexto.ok) return { error: contexto.error };

  const excluiu = tentar(() =>
    executar("delete from custos_veiculo where id = :id and empresa_id = :empresaId", {
      id,
      empresaId: contexto.empresaId,
    }),
  );

  if (!excluiu) {
    return { error: "Não foi possível excluir o custo. Tente novamente." };
  }

  revalidatePath("/veiculos");
  return { error: null };
}
