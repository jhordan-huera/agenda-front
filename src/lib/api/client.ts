import { DataError, type DataErrorCode } from "@/lib/data/errors";
import { recordApiCall, reportServerFailure } from "@/lib/error-reports";

/**
 * Cliente HTTP de la API (agenda-backend).
 *
 * En desarrollo, Vite redirige `/api` al backend (ver vite.config.ts), así que el
 * navegador habla con un único origen y la cookie de sesión funciona sin CORS.
 * En producción, VITE_API_URL puede apuntar a otro dominio.
 */
const API_URL = (import.meta.env.VITE_API_URL ?? "/api").replace(/\/+$/, "");

type QueryValue = string | number | boolean | null | undefined;

interface RequestOptions {
  body?: unknown;
  query?: Record<string, QueryValue>;
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const search = params.toString();
  return `${API_URL}${path}${search ? `?${search}` : ""}`;
}

declare global {
  interface Window {
    /**
     * Las peticiones que public/early-data.js lanza al abrir la página, por ruta: la página de reservas y, en el panel,
     * la sesión y los datos que el panel espera antes de mostrarse.
     */
    __agendaEarly?: Record<string, { response: Promise<Response>; at: number }>;
  }
}

/** Sólo al arrancar: pasado este tiempo, una respuesta adelantada que nadie usó ya no se toma (podría estar vieja). */
const EARLY_MAX_AGE_MS = 10_000;

/** La respuesta adelantada de esta ruta, una sola vez (después, la app pide como siempre). */
function takeEarlyResponse(method: string, path: string, options: RequestOptions): Promise<Response> | null {
  const early = typeof window === "undefined" ? undefined : window.__agendaEarly?.[path];
  if (!early || method !== "GET" || options.query || API_URL !== "/api") return null;
  delete window.__agendaEarly![path];
  return Date.now() - early.at <= EARLY_MAX_AGE_MS ? early.response : null;
}

/** La respuesta adelantada de esta ruta sin tomarla: la app la sigue usando después (main.tsx mira la sesión). */
export function peekEarlyResponse(path: string): Promise<Response> | null {
  const early = typeof window === "undefined" ? undefined : window.__agendaEarly?.[path];
  if (!early || API_URL !== "/api") return null;
  return Date.now() - early.at <= EARLY_MAX_AGE_MS ? early.response : null;
}

/** Hace la petición y devuelve el JSON. Los errores llegan como DataError con mensaje para el usuario. */
export async function apiRequest<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await (takeEarlyResponse(method, path, options) ?? fetch(buildUrl(path, options.query), {
      method,
      // Las rutas públicas (página de reservas, pago) no usan la sesión: van sin la cookie, y algunas
      // respuestas las guarda la CDN (spec 009).
      credentials: path.startsWith("/public/") ? "omit" : "include",
      headers: {
        Accept: "application/json",
        // Protección CSRF: la API rechaza las escrituras sin esta cabecera.
        "X-Requested-With": "fetch",
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    }));
  } catch {
    recordApiCall(method, path, "sin conexión");
    throw new DataError("network", "No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.");
  }
  // Para el aviso de un error (spec 044): el método, la ruta limpia y el estado, sin la consulta.
  recordApiCall(method, path, response.status);

  if (response.status === 204) return undefined as T;
  const payload: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    const error = (payload as { error?: { code?: DataErrorCode; message?: string } } | undefined)?.error;
    // Sin respuesta de la API (p. ej. está apagada y responde el proxy): no es un error de la operación.
    if (!error && response.status >= 500) {
      // La API no llegó a responder (el proxy, el tiempo de espera o la API apagada): la API no lo pudo
      // avisar, así que lo avisa la web (spec 044). Los 5xx con el cuerpo de la API ya los avisó la API.
      reportServerFailure(method, path, response.status);
      throw new DataError("network", "No se pudo conectar con el servidor. Inténtalo de nuevo en unos minutos.");
    }
    throw new DataError(
      error?.code ?? "server",
      error?.message ?? "Ocurrió un error inesperado. Inténtalo de nuevo.",
    );
  }
  return payload as T;
}

export const api = {
  get: <T>(path: string, query?: Record<string, QueryValue>) => apiRequest<T>("GET", path, { query }),
  post: <T>(path: string, body?: unknown) => apiRequest<T>("POST", path, { body: body ?? {} }),
  put: <T>(path: string, body: unknown) => apiRequest<T>("PUT", path, { body }),
  patch: <T>(path: string, body: unknown) => apiRequest<T>("PATCH", path, { body }),
  delete: <T = void>(path: string, body?: unknown) => apiRequest<T>("DELETE", path, { body }),
};
