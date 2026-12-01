import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Car } from "lucide-react";
import { SignupForm } from "@/components/auth/SignupForm";
import { existeAlgumaConta } from "@/lib/sessao";

// Só existe no primeiro acesso, para criar a conta do administrador.
export default async function CadastroPage() {
  // Sem isto o "next build" geraria a página uma vez só e ela nunca se fecharia.
  await connection();
  if (existeAlgumaConta()) redirect("/login");

  return (
    <main className="flex min-h-screen w-full flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <Car size={22} />
          </div>
          <h1 className="text-lg font-semibold">Bem-vindo ao SGA</h1>
          <p className="mt-1 text-sm text-muted">
            Crie a conta do administrador para começar a usar o sistema.
          </p>
        </div>

        <SignupForm />
      </div>
    </main>
  );
}
