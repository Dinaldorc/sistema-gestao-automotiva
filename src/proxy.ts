import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";

// Só uma triagem rápida pela existência do cookie. Quem valida a sessão de
// verdade é exigirUsuario() / empresaDoUsuarioAtual(), junto do acesso aos dados.
// Aqui não se redireciona do /login para "/": com um cookie vencido isso
// criaria um vaivém infinito entre as duas páginas.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPaginaPublica = pathname === "/login" || pathname === "/cadastro";

  if (!isPaginaPublica && !request.cookies.has(COOKIE_SESSAO)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
