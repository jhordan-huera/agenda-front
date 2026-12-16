import { createContext, useContext } from "react";
import type { Session } from "@/lib/auth";
import type { LoginInput, RegisterInput, TwoFactorLoginInput } from "@/lib/validations/auth";
import type { TwoFactorChallenge } from "@/types";

export type SessionStatus = "loading" | "authenticated" | "unauthenticated";

export interface SessionContextValue {
  status: SessionStatus;
  session: Session | null;
  /** Con la verificación en dos pasos activada, todavía no hay sesión: falta el código (verifyTwoFactor). */
  signIn: (input: LoginInput) => Promise<Session | TwoFactorChallenge>;
  verifyTwoFactor: (input: TwoFactorLoginInput) => Promise<Session>;
  signUp: (input: RegisterInput) => Promise<Session>;
  signOut: () => Promise<void>;
  /** Vuelve a leer la sesión (p. ej. tras crear el negocio en el onboarding). */
  refresh: () => Promise<Session | null>;
  /** Cambia la sesión en memoria, sin pedirla otra vez: el modo de pantalla al elegirlo (spec 019). */
  updateSession: (changes: Partial<Pick<Session, "themeMode">>) => void;
  /** Super admin: empieza a gestionar un negocio como si fuera su propietario. */
  enterSupport: (business: { id: string; name: string }) => void;
  exitSupport: () => void;
}

export const SessionContext = createContext<SessionContextValue | null>(null);

/** Dentro del router (SessionRouteSync): avisa que se llegó a una página que sí usa la sesión. */
export const SessionRouteContext = createContext<(() => void) | null>(null);

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession debe usarse dentro de <SessionProvider>");
  return context;
}

/** Negocio activo (tenant). Sólo para componentes dentro del panel, que exige negocio configurado. */
export function useBusinessId(): string {
  const { session } = useSession();
  if (!session?.businessId) throw new Error("No hay un negocio activo en la sesión");
  return session.businessId;
}
