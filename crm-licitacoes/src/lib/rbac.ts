import "server-only";
import { auth } from "./auth";

/** Campos seguros de User para usar em `select`/`include` sempre que uma Server Action
 * trouxer o autor/responsável de outro registro (Deal, Note, Reminder, AuditLog etc.) —
 * `include: { createdBy: true }` traz o objeto User inteiro, incluindo `passwordHash` e
 * os campos de bloqueio de login, direto na resposta da Server Action, visível no
 * navegador de qualquer usuário autenticado que carregasse essa tela (ver auditoria de
 * segurança). Nunca usar `include: { algumaRelacao: true }` para um User sem passar por
 * este `select`. */
export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  allowedStates: true,
  active: true,
} as const;

export type SessionUser = {
  id: string;
  name?: string | null;
  email?: string | null;
  role: "ADMIN" | "USER";
  allowedStates: string[];
  active: boolean;
};

/** Retorna o usuário autenticado ou lança erro. Use em Server Actions/Route Handlers.
 *
 * Também recusa quando a conta foi desativada ou excluída depois do login (ver
 * callback `jwt` em lib/auth.ts, que recarrega `active` do banco a cada verificação de
 * sessão) — a pessoa pode continuar com a sessão aberta no navegador, mas nenhuma
 * Server Action mais executa nada em nome dela a partir daqui. */
export async function requireUser(): Promise<SessionUser> {
  const session = await auth();
  if (!session?.user) {
    throw new Error("Não autenticado");
  }
  const user = session.user as SessionUser;
  if (!user.active) {
    throw new Error("Sua conta foi desativada. Entre em contato com um administrador.");
  }
  return user;
}

/** true se o usuário pode acessar registros do estado (UF) informado. */
export function canAccessState(user: SessionUser, state: string): boolean {
  if (user.role === "ADMIN") return true;
  return user.allowedStates.includes(state);
}

/** Lança erro se o usuário não puder acessar o estado informado. */
export function assertCanAccessState(user: SessionUser, state: string): void {
  if (!canAccessState(user, state)) {
    throw new Error(`Acesso negado: você não tem permissão para o estado ${state}.`);
  }
}

/** Cláusula Prisma `where` para restringir Deals aos estados permitidos do usuário. */
export function stateScopeWhere(user: SessionUser) {
  if (user.role === "ADMIN") return {};
  return { state: { in: user.allowedStates } };
}

export function requireAdmin(user: SessionUser): void {
  if (user.role !== "ADMIN") {
    throw new Error("Acesso negado: ação restrita a administradores.");
  }
}
