import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { forgetBootColors } from "@/features/branding/brand-boot";
import { authService, isTwoFactorChallenge, type Session } from "@/lib/auth";
import { setApiUnreachable } from "@/lib/connection-status";
import { rememberSessionHint } from "@/lib/auth/session-hint";
import { DataError } from "@/lib/data/errors";
import { setErrorContext } from "@/lib/error-reports";
import { isPatientPath } from "@/lib/patient-paths";
import { SessionContext, SessionRouteContext, type SessionContextValue, type SessionStatus } from "./use-session";

/** Cada cuánto se vuelve a pedir la sesión si la API no responde al arrancar. */
const SESSION_RETRY_MS = 5000;

/** Negocio que el super admin está gestionando (por pestaña: sobrevive a recargar la página). */
const SUPPORT_KEY = "agendo:support-business";
type SupportBusiness = { id: string; name: string };

function readSupport(): SupportBusiness | null {
  try {
    const raw = sessionStorage.getItem(SUPPORT_KEY);
    return raw ? (JSON.parse(raw) as SupportBusiness) : null;
  } catch {
    return null;
  }
}

function writeSupport(business: SupportBusiness | null) {
  try {
    if (business) sessionStorage.setItem(SUPPORT_KEY, JSON.stringify(business));
    else sessionStorage.removeItem(SUPPORT_KEY);
  } catch {
    // Sin almacenamiento disponible: el modo soporte dura hasta recargar.
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [support, setSupport] = useState<SupportBusiness | null>(readSupport);
  // Las páginas de los pacientes no usan la cuenta: ahí no se pide la sesión (una llamada menos a la API por
  // visita) y sigue en "loading". Se pide al pasar a otra página (SessionRouteSync), y desde ahí, siempre.
  const [needed, setNeeded] = useState(() => !isPatientPath(window.location.pathname));
  const needSession = useCallback(() => setNeeded(true), []);

  const applySession = useCallback((next: Session | null) => {
    setSession(next);
    setStatus(next ? "authenticated" : "unauthenticated");
    rememberSessionHint(Boolean(next));
    return next;
  }, []);

  const updateSession = useCallback((changes: Partial<Pick<Session, "themeMode">>) => {
    setSession((current) => (current ? { ...current, ...changes } : current));
  }, []);

  const refresh = useCallback(async () => {
    const current = await authService.getSession().catch(() => null);
    if (!current) queryClient.clear();
    return applySession(current);
  }, [applySession, queryClient]);

  useEffect(() => {
    if (!needed) return;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      clearTimeout(retry);
      authService.getSession().then(
        (current) => {
          setApiUnreachable(false);
          if (!cancelled) applySession(current);
        },
        (error: unknown) => {
          if (cancelled) return;
          // Sin conexión con la API (sin internet, o una wifi sin salida; p. ej. al abrir la app
          // instalada sin señal): se sigue en la pantalla de carga con el aviso y se reintenta, en
          // vez de mandar al login como si la sesión se hubiera cerrado.
          if (error instanceof DataError && error.code === "network") {
            setApiUnreachable(true);
            retry = setTimeout(load, SESSION_RETRY_MS);
            window.addEventListener("online", load, { once: true });
            return;
          }
          applySession(null);
        },
      );
    };
    load();
    return () => {
      cancelled = true;
      clearTimeout(retry);
      window.removeEventListener("online", load);
    };
  }, [applySession, needed]);

  useEffect(() => {
    // La API respondió 401 (sesión caducada o cerrada desde otro dispositivo): se vuelve a leer la
    // sesión y, si ya no existe, los layouts redirigen al login. Con `two_factor_required` (super admin
    // sin la verificación en dos pasos), la sesión nueva lo dice y el panel le pide activarla. Con
    // `password_change_required` (spec 054), igual: la sesión dice que falta crear la contraseña.
    const needsSession = (error: unknown) =>
      error instanceof DataError &&
      (error.code === "unauthorized" || error.code === "two_factor_required" || error.code === "password_change_required");
    const queries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error" && needsSession(event.action.error)) void refresh();
    });
    const mutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error" && needsSession(event.action.error)) void refresh();
    });
    return () => {
      queries();
      mutations();
    };
  }, [queryClient, refresh]);

  const updateSupport = useCallback((business: SupportBusiness | null) => {
    writeSupport(business);
    setSupport(business);
  }, []);

  // El modo soporte sólo existe para el super admin: el resto ve su sesión tal cual.
  const effectiveSession = useMemo<Session | null>(
    () =>
      session?.platformRole === "super_admin" && support
        ? {
            ...session,
            businessId: support.id,
            role: "owner",
            businessStatus: "active",
            // En modo soporte el super admin tiene el acceso del propietario, salvo la historia clínica
            // (spec 025): no la ve ni la cambia, y la API también lo rechaza.
            clinicalAccess: false,
            professionalId: null,
            support: { businessName: support.name },
          }
        : session,
    [session, support],
  );

  // Los avisos de errores (spec 044) dicen el tipo de usuario y, en el panel, el negocio por su identificador.
  useEffect(() => {
    setErrorContext({
      businessId: effectiveSession?.businessId ?? null,
      superAdmin: effectiveSession?.platformRole === "super_admin",
      signedIn: Boolean(effectiveSession),
    });
  }, [effectiveSession]);

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      session: effectiveSession,
      refresh,
      updateSession,
      enterSupport: (business) => updateSupport({ id: business.id, name: business.name }),
      exitSupport: () => updateSupport(null),
      signIn: async (input) => {
        const result = await authService.signIn(input);
        return isTwoFactorChallenge(result) ? result : applySession(result)!;
      },
      verifyTwoFactor: async (input) => applySession(await authService.verifyTwoFactor(input))!,
      signUp: async (input) => applySession(await authService.signUp(input))!,
      signOut: async () => {
        await authService.signOut();
        // Los colores que recuerda la pantalla de carga: otra persona puede entrar en este equipo.
        forgetBootColors();
        updateSupport(null);
        queryClient.clear();
        applySession(null);
      },
    }),
    [status, effectiveSession, refresh, updateSession, applySession, queryClient, updateSupport],
  );

  return (
    <SessionContext.Provider value={value}>
      <SessionRouteContext value={needSession}>{children}</SessionRouteContext>
    </SessionContext.Provider>
  );
}

/** Dentro del router (RootLayout): al llegar a una página que no es de pacientes, se pide la sesión. */
export function SessionRouteSync() {
  const { pathname } = useLocation();
  const needSession = useContext(SessionRouteContext);
  const patientPage = isPatientPath(pathname);
  useLayoutEffect(() => {
    if (!patientPage) needSession?.();
  }, [patientPage, needSession]);
  return null;
}
