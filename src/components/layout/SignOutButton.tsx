import { LogOut } from "lucide-react";
import { sair } from "@/lib/actions/autenticacao";

export function SignOutButton() {
  return (
    <form action={sair} className="flex">
      <button type="submit" title="Sair" className="text-muted hover:text-foreground">
        <LogOut size={18} />
      </button>
    </form>
  );
}
