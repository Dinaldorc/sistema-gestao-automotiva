"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { empresaDoUsuarioAtual } from "@/lib/actions/empresa";
import { consultar, consultarUm, emCentavos, executar, transacao } from "@/lib/db";
import type { StatusVeiculo, StatusVenda } from "@/types";

const STATUS_VALIDOS: StatusVenda[] = ["concluida", "cancelada", "pendente"];

const STATUS_VEICULO_POR_VENDA: Record<StatusVenda, StatusVeiculo> = {
  concluida: "vendido",
  pendente: "reservado",
  cancelada: "disponivel",
};

type Contexto = Extract<Awaited<ReturnType<typeof empresaDoUsuarioAtual>>, { ok: true }>;

export interface VendaFormState {
  error: string | null;
  success: boolean;
}

interface DadosVenda {
  veiculo_id: string;
  cliente_id: string;
  vendedor_id: string;
  data: string;
  valor: number;
  status: StatusVenda;
}

interface VendaExistente {
  id: string;
  veiculo_id: string;
  status: StatusVenda;
}

function parseVendaForm(formData: FormData): { data: DadosVenda } | { error: string } {
  const veiculoId = String(formData.get("veiculo_id") ?? "").trim();
  const clienteId = String(formData.get("cliente_id") ?? "").trim();
  const vendedorId = String(formData.get("vendedor_id") ?? "").trim();
  const data = String(formData.get("data") ?? "").trim();
  const valor = Number(formData.get("valor"));
  const status = String(formData.get("status") ?? "concluida");

  if (!veiculoId) return { error: "Selecione o veículo." };
  if (!clienteId) return { error: "Selecione o cliente." };
  if (!vendedorId) return { error: "Selecione o vendedor." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(Date.parse(data))) {
    return { error: "Data inválida." };
  }
  if (!Number.isFinite(valor) || valor <= 0) return { error: "Valor inválido." };
  if (!STATUS_VALIDOS.includes(status as StatusVenda)) return { error: "Status inválido." };

  return {
    data: {
      veiculo_id: veiculoId,
      cliente_id: clienteId,
      vendedor_id: vendedorId,
      data,
      valor: emCentavos(valor),
      status: status as StatusVenda,
    },
  };
}

function custoTotalDoVeiculo(contexto: Contexto, veiculoId: string): number {
  const parametros = { veiculoId, empresaId: contexto.empresaId };
  const veiculo = consultarUm<{ custo_aquisicao: number }>(
    "select custo_aquisicao from veiculos where id = :veiculoId and empresa_id = :empresaId",
    parametros,
  );
  const extras = consultar<{ valor: number }>(
    "select valor from custos_veiculo where veiculo_id = :veiculoId and empresa_id = :empresaId",
    parametros,
  );

  return extras.reduce((soma, c) => soma + c.valor, veiculo?.custo_aquisicao ?? 0);
}

function validarReferencias(
  contexto: Contexto,
  dados: DadosVenda,
  vendaAtual: VendaExistente | null,
): string | null {
  const { empresaId } = contexto;

  const cliente = consultarUm(
    "select id from clientes where id = :id and empresa_id = :empresaId",
    { id: dados.cliente_id, empresaId },
  );
  if (!cliente) return "Cliente não encontrado.";

  const vendedor = consultarUm(
    "select id from usuarios where id = :id and empresa_id = :empresaId",
    { id: dados.vendedor_id, empresaId },
  );
  if (!vendedor) return "Vendedor não encontrado.";

  const veiculo = consultarUm<{ status: StatusVeiculo }>(
    "select status from veiculos where id = :id and empresa_id = :empresaId",
    { id: dados.veiculo_id, empresaId },
  );
  if (!veiculo) return "Veículo não encontrado.";

  // Venda cancelada não ocupa o veículo, então não precisa de disponibilidade.
  if (dados.status === "cancelada") return null;

  const jaVinculadoNestaVenda =
    vendaAtual !== null &&
    vendaAtual.veiculo_id === dados.veiculo_id &&
    vendaAtual.status !== "cancelada";
  if (
    !jaVinculadoNestaVenda &&
    veiculo.status !== "disponivel" &&
    veiculo.status !== "reservado"
  ) {
    return "Este veículo não está disponível para venda.";
  }

  // "is not" (e não "<>") para também funcionar quando ainda não há venda atual.
  const outraVenda = consultarUm(
    `select id from vendas
     where veiculo_id = :veiculoId and empresa_id = :empresaId
       and status <> 'cancelada' and id is not :vendaAtualId
     limit 1`,
    { veiculoId: dados.veiculo_id, empresaId, vendaAtualId: vendaAtual?.id ?? null },
  );
  if (outraVenda) return "Este veículo já está em outra venda.";

  return null;
}

function sincronizarVeiculos(
  contexto: Contexto,
  antes: { veiculo_id: string; status: StatusVenda } | null,
  depois: { veiculo_id: string; status: StatusVenda } | null,
): void {
  function definirStatus(veiculoId: string, status: StatusVeiculo) {
    executar("update veiculos set status = :status where id = :veiculoId and empresa_id = :empresaId", {
      status,
      veiculoId,
      empresaId: contexto.empresaId,
    });
  }

  if (
    antes &&
    antes.status !== "cancelada" &&
    (!depois || depois.veiculo_id !== antes.veiculo_id || depois.status === "cancelada")
  ) {
    definirStatus(antes.veiculo_id, "disponivel");
  }

  if (depois && depois.status !== "cancelada") {
    definirStatus(depois.veiculo_id, STATUS_VEICULO_POR_VENDA[depois.status]);
  }
}

function revalidarTudo() {
  revalidatePath("/vendas");
  revalidatePath("/veiculos");
  revalidatePath("/clientes");
  revalidatePath("/");
}

function buscarVenda(contexto: Contexto, id: string): VendaExistente | null {
  return consultarUm<VendaExistente>(
    "select id, veiculo_id, status from vendas where id = :id and empresa_id = :empresaId",
    { id, empresaId: contexto.empresaId },
  );
}

/**
 * Validação, venda e status do veículo rodam na mesma transação: se qualquer
 * parte falhar, nada é gravado. A operação devolve a mensagem de erro de
 * validação (antes de gravar qualquer coisa) ou null se deu certo.
 */
function gravar(operacao: () => string | null, mensagemDeFalha: string): string | null {
  try {
    return transacao(operacao);
  } catch (erro) {
    console.error("[vendas]", erro);
    return mensagemDeFalha;
  }
}

export async function criarVenda(
  _prevState: VendaFormState,
  formData: FormData,
): Promise<VendaFormState> {
  const contexto = await empresaDoUsuarioAtual();
  if (!contexto.ok) return { error: contexto.error, success: false };

  const parsed = parseVendaForm(formData);
  if ("error" in parsed) return { error: parsed.error, success: false };
  const dados = parsed.data;

  const error = gravar(() => {
    const erroReferencia = validarReferencias(contexto, dados, null);
    if (erroReferencia) return erroReferencia;

    const lucro = emCentavos(dados.valor - custoTotalDoVeiculo(contexto, dados.veiculo_id));
    executar(
      `insert into vendas
         (id, empresa_id, veiculo_id, cliente_id, vendedor_id, data, valor, lucro, status)
       values
         (:id, :empresa_id, :veiculo_id, :cliente_id, :vendedor_id, :data, :valor, :lucro, :status)`,
      { id: randomUUID(), empresa_id: contexto.empresaId, ...dados, lucro },
    );
    sincronizarVeiculos(contexto, null, dados);
    return null;
  }, "Não foi possível salvar a venda. Tente novamente.");
  if (error) return { error, success: false };

  revalidarTudo();
  return { error: null, success: true };
}

export async function atualizarVenda(
  _prevState: VendaFormState,
  formData: FormData,
): Promise<VendaFormState> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Venda inválida.", success: false };

  const contexto = await empresaDoUsuarioAtual();
  if (!contexto.ok) return { error: contexto.error, success: false };

  const parsed = parseVendaForm(formData);
  if ("error" in parsed) return { error: parsed.error, success: false };
  const dados = parsed.data;

  const error = gravar(() => {
    const atual = buscarVenda(contexto, id);
    if (!atual) return "Venda não encontrada.";

    const erroReferencia = validarReferencias(contexto, dados, atual);
    if (erroReferencia) return erroReferencia;

    const lucro = emCentavos(dados.valor - custoTotalDoVeiculo(contexto, dados.veiculo_id));
    executar(
      `update vendas
       set veiculo_id = :veiculo_id,
           cliente_id = :cliente_id,
           vendedor_id = :vendedor_id,
           data = :data,
           valor = :valor,
           lucro = :lucro,
           status = :status
       where id = :id and empresa_id = :empresa_id`,
      { id, empresa_id: contexto.empresaId, ...dados, lucro },
    );
    sincronizarVeiculos(contexto, atual, dados);
    return null;
  }, "Não foi possível atualizar a venda. Tente novamente.");
  if (error) return { error, success: false };

  revalidarTudo();
  return { error: null, success: true };
}

export async function excluirVenda(id: string): Promise<{ error: string | null }> {
  const contexto = await empresaDoUsuarioAtual();
  if (!contexto.ok) return { error: contexto.error };

  const error = gravar(() => {
    const atual = buscarVenda(contexto, id);
    if (!atual) return "Venda não encontrada.";

    executar("delete from vendas where id = :id and empresa_id = :empresaId", {
      id,
      empresaId: contexto.empresaId,
    });
    sincronizarVeiculos(contexto, atual, null);
    return null;
  }, "Não foi possível excluir a venda. Ela pode ter parcelas vinculadas.");
  if (error) return { error };

  revalidarTudo();
  return { error: null };
}
