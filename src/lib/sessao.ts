import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";
import { consultarUm, executar } from "@/lib/db";
import type { PapelUsuario } from "@/types";

const DURACAO_SEGUNDOS = 60 * 60 * 24 * 30;

export interface UsuarioSessao {
  id: string;
  empresaId: string;
  nome: string;
  papel: PapelUsuario;
  ativo: boolean;
}

function hashDoToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function iniciarSessao(usuarioId: string): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const agora = Date.now();

  executar("delete from sessoes where expira_em <= :agora", { agora });
  executar(
    `insert into sessoes (token_hash, usuario_id, expira_em)
     values (:tokenHash, :usuarioId, :expiraEm)`,
    { tokenHash: hashDoToken(token), usuarioId, expiraEm: agora + DURACAO_SEGUNDOS * 1000 },
  );

  (await cookies()).set(COOKIE_SESSAO, token, {
    httpOnly: true,
    sameSite: "lax",
    // O sistema roda em http://localhost, sem HTTPS; com "secure" ligado alguns
    // navegadores descartariam o cookie.
    secure: false,
    maxAge: DURACAO_SEGUNDOS,
    path: "/",
  });
}

export async function encerrarSessao(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_SESSAO)?.value;
  if (token) {
    executar("delete from sessoes where token_hash = :tokenHash", {
      tokenHash: hashDoToken(token),
    });
  }
  cookieStore.delete(COOKIE_SESSAO);
}

/** Dono da sessão, mesmo se estiver inativo: confira `ativo` antes de dar acesso. */
export const buscarSessao = cache(async (): Promise<UsuarioSessao | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return null;

  const linha = consultarUm<{
    id: string;
    empresa_id: string;
    nome: string;
    papel: PapelUsuario;
    ativo: number;
  }>(
    `select u.id, u.empresa_id, u.nome, u.papel, u.ativo
     from sessoes s join usuarios u on u.id = s.usuario_id
     where s.token_hash = :tokenHash and s.expira_em > :agora`,
    { tokenHash: hashDoToken(token), agora: Date.now() },
  );
  if (!linha) return null;

  return {
    id: linha.id,
    empresaId: linha.empresa_id,
    nome: linha.nome,
    papel: linha.papel,
    ativo: linha.ativo === 1,
  };
});

/** Para páginas e leituras: sem sessão válida, manda para o login. */
export async function exigirUsuario(): Promise<UsuarioSessao> {
  const usuario = await buscarSessao();
  if (!usuario) redirect("/login");
  if (!usuario.ativo) redirect("/login?erro=inativo");
  return usuario;
}

export function existeAlgumaConta(): boolean {
  return consultarUm("select 1 as existe from usuarios limit 1") !== null;
}
