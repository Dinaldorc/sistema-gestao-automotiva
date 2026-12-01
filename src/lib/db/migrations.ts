export const EMPRESA_PADRAO_ID = "00000000-0000-0000-0000-000000000001";

// Cada item é uma versão do banco, aplicada em ordem e uma única vez (a versão
// atual fica em PRAGMA user_version). Nunca altere um item já publicado: para
// mudar o banco, acrescente um novo no final da lista.
export const MIGRATIONS: string[] = [
  `
  create table empresas (
    id text primary key not null,
    nome text not null,
    created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) strict;

  create table usuarios (
    id text primary key not null,
    empresa_id text not null references empresas(id),
    nome text not null,
    email text not null unique collate nocase,
    senha_hash text not null,
    papel text not null default 'vendedor' check (papel in ('admin', 'vendedor')),
    ativo integer not null default 1 check (ativo in (0, 1)),
    created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) strict;

  -- Guarda só o hash do token: quem ler o banco não consegue usar as sessões.
  create table sessoes (
    token_hash text primary key not null,
    usuario_id text not null references usuarios(id) on delete cascade,
    expira_em integer not null
  ) strict;

  create table fornecedores (
    id text primary key not null,
    empresa_id text not null references empresas(id),
    nome text not null,
    tipo text not null default 'pessoa_fisica'
      check (tipo in ('pessoa_fisica', 'revendedora')),
    documento text,
    telefone text,
    created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) strict;

  create table veiculos (
    id text primary key not null,
    empresa_id text not null references empresas(id),
    marca text not null,
    modelo text not null,
    ano integer not null,
    valor real not null,
    status text not null default 'disponivel'
      check (status in ('disponivel', 'vendido', 'reservado', 'manutencao')),
    combustivel text,
    cambio text,
    fornecedor_id text references fornecedores(id),
    origem text not null default 'compra' check (origem in ('compra', 'troca', 'entrada')),
    custo_aquisicao real not null default 0,
    data_aquisicao text check (data_aquisicao is date(data_aquisicao)),
    created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) strict;

  create table custos_veiculo (
    id text primary key not null,
    empresa_id text not null references empresas(id),
    veiculo_id text not null references veiculos(id) on delete cascade,
    descricao text not null,
    valor real not null check (valor >= 0),
    data text not null check (data is date(data)),
    created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) strict;

  create table clientes (
    id text primary key not null,
    empresa_id text not null references empresas(id),
    nome text not null,
    telefone text,
    documento text,
    created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) strict;

  create table vendas (
    id text primary key not null,
    empresa_id text not null references empresas(id),
    veiculo_id text not null references veiculos(id),
    cliente_id text not null references clientes(id),
    vendedor_id text not null references usuarios(id),
    data text not null check (data is date(data)),
    valor real not null,
    lucro real not null default 0,
    status text not null default 'concluida'
      check (status in ('concluida', 'cancelada', 'pendente')),
    created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) strict;

  create table parcelas (
    id text primary key not null,
    empresa_id text not null references empresas(id),
    venda_id text not null references vendas(id),
    valor real not null,
    vencimento text not null check (vencimento is date(vencimento)),
    status text not null default 'em_aberto'
      check (status in ('paga', 'em_aberto', 'atrasada')),
    created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) strict;

  create index sessoes_usuario on sessoes(usuario_id);
  create index veiculos_fornecedor on veiculos(fornecedor_id);
  create index custos_veiculo_veiculo on custos_veiculo(veiculo_id);
  create index vendas_veiculo on vendas(veiculo_id);
  create index vendas_cliente on vendas(cliente_id);
  create index vendas_vendedor on vendas(vendedor_id);
  create index parcelas_venda on parcelas(venda_id);

  -- A revendedora desta instalação. O nome é editado em Configurações.
  insert into empresas (id, nome) values ('${EMPRESA_PADRAO_ID}', 'Minha Revendedora');
  `,
];
