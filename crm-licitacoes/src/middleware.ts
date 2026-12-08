import NextAuth from "next-auth";
import { authConfig } from "./lib/auth.config";

export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  // Protege todas as rotas exceto assets estáticos, API do NextAuth e arquivos comuns
  // (robots.txt, sitemap, manifest, ícones/imagens/fontes) — sem isso, qualquer bot/
  // crawler que bata nesses caminhos também invoca a função de autenticação à toa,
  // consumindo a cota de invocações da Vercel sem necessidade nenhuma.
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff|woff2|ttf)$).*)",
  ],
};
