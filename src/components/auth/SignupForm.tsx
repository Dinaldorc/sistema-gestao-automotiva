"use client";

import { useState, useTransition, type FormEvent } from "react";
import { criarPrimeiraConta } from "@/lib/actions/autenticacao";

export function SignupForm() {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro(null);
    const formData = new FormData(event.currentTarget);

    // Quando dá certo, a própria action já entra e redireciona para o dashboard.
    startTransition(async () => {
      const result = await criarPrimeiraConta(formData);
      if (result?.error) setErro(result.error);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="nome" className="mb-1.5 block text-sm text-muted">
          Nome
        </label>
        <input
          id="nome"
          name="nome"
          autoComplete="name"
          type="text"
          required
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
          placeholder="Seu nome completo"
        />
      </div>

      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm text-muted">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          autoComplete="username"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
          placeholder="voce@empresa.com"
        />
      </div>

      <div>
        <label htmlFor="senha" className="mb-1.5 block text-sm text-muted">
          Senha
        </label>
        <input
          id="senha"
          name="senha"
          autoComplete="new-password"
          type="password"
          required
          minLength={6}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
          placeholder="••••••••"
        />
      </div>

      {erro && <p className="text-sm text-red-400">{erro}</p>}

      <button
        type="submit"
        disabled={carregando}
        className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-medium text-surface-2 hover:opacity-90 disabled:opacity-50"
      >
        {carregando ? "Criando conta..." : "Criar conta"}
      </button>
    </form>
  );
}
