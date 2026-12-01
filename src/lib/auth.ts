import { consultarUm } from "@/lib/db";
import { exigirUsuario, type UsuarioSessao } from "@/lib/sessao";

export async function getUsuarioAtual(): Promise<UsuarioSessao> {
  return exigirUsuario();
}

export async function getEmpresaAtual(): Promise<{ nome: string } | null> {
  const { empresaId } = await exigirUsuario();
  return consultarUm<{ nome: string }>("select nome from empresas where id = :empresaId", {
    empresaId,
  });
}
