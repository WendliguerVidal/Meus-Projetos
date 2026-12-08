import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "ADMIN" | "USER";
      allowedStates: string[];
      /** false quando o usuário foi desativado ou excluído desde o login (ver
       * requireUser() em rbac.ts, que recusa a ação nesse caso). */
      active: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    role?: "ADMIN" | "USER";
    allowedStates?: string[];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: "ADMIN" | "USER";
    allowedStates?: string[];
    active?: boolean;
  }
}
