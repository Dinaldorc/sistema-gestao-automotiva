import { consultar } from "@/lib/db";
import { exigirUsuario } from "@/lib/sessao";
import type {
  Cliente,
  CustoVeiculo,
  Fornecedor,
  OrigemVeiculo,
  PapelUsuario,
  Parcela,
  StatusParcela,
  StatusVeiculo,
  StatusVenda,
  TipoFornecedor,
  Veiculo,
  Vendedor,
} from "@/types";

// Toda leitura exige sessão e filtra pela empresa do usuário. O banco não tem
// nenhuma proteção por trás disso: uma consulta nova precisa fazer o mesmo.

// O SQLite ordena texto byte a byte ("Álvaro" iria depois de "Zeca").
function porNome(a: { nome: string }, b: { nome: string }): number {
  return a.nome.localeCompare(b.nome, "pt-BR");
}

export async function getVeiculos(): Promise<Veiculo[]> {
  const { empresaId } = await exigirUsuario();
  const linhas = consultar<{
    id: string;
    empresa_id: string;
    marca: string;
    modelo: string;
    ano: number;
    valor: number;
    status: StatusVeiculo;
    combustivel: string | null;
    cambio: string | null;
    fornecedor_id: string | null;
    fornecedor_nome: string | null;
    origem: OrigemVeiculo;
    custo_aquisicao: number;
    data_aquisicao: string | null;
  }>(
    `select v.id, v.empresa_id, v.marca, v.modelo, v.ano, v.valor, v.status, v.combustivel,
            v.cambio, v.fornecedor_id, f.nome as fornecedor_nome, v.origem,
            v.custo_aquisicao, v.data_aquisicao
     from veiculos v
     left join fornecedores f on f.id = v.fornecedor_id
     where v.empresa_id = :empresaId
     order by v.created_at desc`,
    { empresaId },
  );

  return linhas.map((v) => ({
    id: v.id,
    empresaId: v.empresa_id,
    marca: v.marca,
    modelo: v.modelo,
    ano: v.ano,
    valor: v.valor,
    status: v.status,
    combustivel: v.combustivel ?? "",
    cambio: v.cambio ?? "",
    fornecedorId: v.fornecedor_id,
    fornecedorNome: v.fornecedor_nome,
    origem: v.origem,
    custoAquisicao: v.custo_aquisicao,
    dataAquisicao: v.data_aquisicao,
  }));
}

export async function getClientes(): Promise<Cliente[]> {
  const { empresaId } = await exigirUsuario();
  const linhas = consultar<{
    id: string;
    empresa_id: string;
    nome: string;
    telefone: string | null;
    documento: string | null;
  }>(
    `select id, empresa_id, nome, telefone, documento
     from clientes
     where empresa_id = :empresaId
     order by created_at desc`,
    { empresaId },
  );

  return linhas.map((c) => ({
    id: c.id,
    empresaId: c.empresa_id,
    nome: c.nome,
    telefone: c.telefone ?? "",
    documento: c.documento ?? "",
  }));
}

export async function getFornecedores(): Promise<Fornecedor[]> {
  const { empresaId } = await exigirUsuario();
  const linhas = consultar<{
    id: string;
    empresa_id: string;
    nome: string;
    tipo: TipoFornecedor;
    documento: string | null;
    telefone: string | null;
  }>(
    `select id, empresa_id, nome, tipo, documento, telefone
     from fornecedores
     where empresa_id = :empresaId`,
    { empresaId },
  );

  return linhas
    .map((f) => ({
      id: f.id,
      empresaId: f.empresa_id,
      nome: f.nome,
      tipo: f.tipo,
      documento: f.documento ?? "",
      telefone: f.telefone ?? "",
    }))
    .sort(porNome);
}

export async function getCustosVeiculo(): Promise<CustoVeiculo[]> {
  const { empresaId } = await exigirUsuario();
  const linhas = consultar<{
    id: string;
    empresa_id: string;
    veiculo_id: string;
    descricao: string;
    valor: number;
    data: string;
  }>(
    `select id, empresa_id, veiculo_id, descricao, valor, data
     from custos_veiculo
     where empresa_id = :empresaId
     order by data, created_at`,
    { empresaId },
  );

  return linhas.map((c) => ({
    id: c.id,
    empresaId: c.empresa_id,
    veiculoId: c.veiculo_id,
    descricao: c.descricao,
    valor: c.valor,
    data: c.data,
  }));
}

export interface VendaDetalhada {
  id: string;
  veiculoId: string;
  clienteId: string;
  vendedorId: string;
  data: string;
  valor: number;
  lucro: number;
  status: StatusVenda;
  veiculo: { marca: string; modelo: string } | null;
  cliente: { id: string; nome: string } | null;
  vendedor: { nome: string } | null;
}

export async function getVendas(): Promise<VendaDetalhada[]> {
  const { empresaId } = await exigirUsuario();
  const linhas = consultar<{
    id: string;
    veiculo_id: string;
    cliente_id: string;
    vendedor_id: string;
    data: string;
    valor: number;
    lucro: number;
    status: StatusVenda;
    marca: string;
    modelo: string;
    cliente_nome: string;
    vendedor_nome: string;
  }>(
    `select v.id, v.veiculo_id, v.cliente_id, v.vendedor_id, v.data, v.valor, v.lucro, v.status,
            ve.marca, ve.modelo, c.nome as cliente_nome, u.nome as vendedor_nome
     from vendas v
     join veiculos ve on ve.id = v.veiculo_id
     join clientes c on c.id = v.cliente_id
     join usuarios u on u.id = v.vendedor_id
     where v.empresa_id = :empresaId
     order by v.data desc, v.created_at desc`,
    { empresaId },
  );

  return linhas.map((v) => ({
    id: v.id,
    veiculoId: v.veiculo_id,
    clienteId: v.cliente_id,
    vendedorId: v.vendedor_id,
    data: v.data,
    valor: v.valor,
    lucro: v.lucro,
    status: v.status,
    veiculo: { marca: v.marca, modelo: v.modelo },
    cliente: { id: v.cliente_id, nome: v.cliente_nome },
    vendedor: { nome: v.vendedor_nome },
  }));
}

export async function getVendedores(): Promise<Vendedor[]> {
  const { empresaId } = await exigirUsuario();
  const linhas = consultar<{
    id: string;
    empresa_id: string;
    nome: string;
    papel: PapelUsuario;
    ativo: number;
  }>(
    `select id, empresa_id, nome, papel, ativo
     from usuarios
     where empresa_id = :empresaId`,
    { empresaId },
  );

  return linhas
    .map((u) => ({
      id: u.id,
      empresaId: u.empresa_id,
      nome: u.nome,
      papel: u.papel,
      ativo: u.ativo === 1,
    }))
    .sort(porNome);
}

export async function getParcelas(): Promise<Parcela[]> {
  const { empresaId } = await exigirUsuario();
  const linhas = consultar<{
    id: string;
    empresa_id: string;
    venda_id: string;
    valor: number;
    vencimento: string;
    status: StatusParcela;
  }>(
    `select id, empresa_id, venda_id, valor, vencimento, status
     from parcelas
     where empresa_id = :empresaId
     order by vencimento, created_at`,
    { empresaId },
  );

  return linhas.map((p) => ({
    id: p.id,
    empresaId: p.empresa_id,
    vendaId: p.venda_id,
    valor: p.valor,
    vencimento: p.vencimento,
    status: p.status,
  }));
}

export interface ParcelaDetalhada {
  id: string;
  vendaId: string;
  valor: number;
  vencimento: string;
  status: StatusParcela;
  venda: {
    data: string;
    veiculo: { marca: string; modelo: string } | null;
    cliente: { nome: string } | null;
  } | null;
}

export async function getParcelasDetalhadas(): Promise<ParcelaDetalhada[]> {
  const { empresaId } = await exigirUsuario();
  const linhas = consultar<{
    id: string;
    venda_id: string;
    valor: number;
    vencimento: string;
    status: StatusParcela;
    venda_data: string;
    marca: string;
    modelo: string;
    cliente_nome: string;
  }>(
    `select p.id, p.venda_id, p.valor, p.vencimento, p.status,
            v.data as venda_data, ve.marca, ve.modelo, c.nome as cliente_nome
     from parcelas p
     join vendas v on v.id = p.venda_id
     join veiculos ve on ve.id = v.veiculo_id
     join clientes c on c.id = v.cliente_id
     where p.empresa_id = :empresaId
     order by p.vencimento, p.created_at`,
    { empresaId },
  );

  return linhas.map((p) => ({
    id: p.id,
    vendaId: p.venda_id,
    valor: p.valor,
    vencimento: p.vencimento,
    status: p.status,
    venda: {
      data: p.venda_data,
      veiculo: { marca: p.marca, modelo: p.modelo },
      cliente: { nome: p.cliente_nome },
    },
  }));
}
