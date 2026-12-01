import { buscarSessao } from "@/lib/sessao";

/**
 * Toda Server Action que mexe em dados começa por aqui. A empresa vem sempre da
 * sessão, nunca do navegador, e toda consulta precisa filtrar por esse empresaId.
 */
export async function empresaDoUsuarioAtual() {
  const usuario = await buscarSessao();
  if (!usuario) return { ok: false as const, error: "Não autenticado." };
  if (!usuario.ativo) return { ok: false as const, error: "Sua conta foi desativada." };

  return {
    ok: true as const,
    empresaId: usuario.empresaId,
    usuarioId: usuario.id,
    papel: usuario.papel,
  };
}
