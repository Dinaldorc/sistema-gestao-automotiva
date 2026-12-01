import { TAMANHO_MINIMO_SENHA } from "@/lib/senha.mjs";

interface NovaConta {
  nome: string;
  email: string;
  senha: string;
}

export function validarNovaConta(formData: FormData): { data: NovaConta } | { error: string } {
  const nome = String(formData.get("nome") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");

  if (!nome) return { error: "Nome é obrigatório." };
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return { error: "E-mail inválido." };
  if (senha.length < TAMANHO_MINIMO_SENHA) {
    return { error: `A senha precisa ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.` };
  }

  return { data: { nome, email, senha } };
}
