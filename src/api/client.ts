/**
 * Cliente HTTP de la aplicación web.
 *
 * Todas las peticiones llevan las credenciales de servicio que exige el
 * backend (`x-api-key` y `user-agent`) y, cuando existe sesión, el token del
 * usuario en `Authorization`.
 *
 * En producción estas credenciales no deben viajar en el bundle: la app web
 * quedará detrás de un proxy que las inyecte. Por ahora se leen de variables
 * de entorno de Vite para no dejarlas escritas en el código.
 */

/**
 * Configuración inyectada por vite.config.ts.
 *
 * No se usa `import.meta.env` porque Vite expande `$VAR` dentro de los valores
 * del .env, y la API key de este proyecto contiene un `$`. El config lee el
 * archivo sin procesarlo y define estas constantes con el valor exacto.
 */
declare const __API_URL__: string;
declare const __API_KEY__: string;
declare const __API_USER_AGENT__: string;

type RuntimeConfig = {
  apiUrl?: string;
  apiKey?: string;
  apiUserAgent?: string;
};

declare global {
  interface Window {
    __CHANGING_CONFIG__?: RuntimeConfig;
  }
}

// En el contenedor, nginx genera /config.js con las variables de Cloud Run.
// En desarrollo, el archivo público está vacío y se usan las constantes de
// Vite que vienen del .env local.
const runtimeConfig =
  typeof window !== 'undefined' ? window.__CHANGING_CONFIG__ : undefined;

const BASE_URL = runtimeConfig?.apiUrl || __API_URL__;
const API_KEY = runtimeConfig?.apiKey || __API_KEY__;
const USER_AGENT = runtimeConfig?.apiUserAgent || __API_USER_AGENT__;

const TOKEN_KEY = 'changing.token';

export type ApiErrorPayload = {
  code: string;
  message: string;
  details?: unknown;
};

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Sin persistencia; la sesión vive en memoria hasta recargar.
  }
}

/** Idioma actual, para que el backend responda en el mismo. */
function currentLangHeader(): string {
  try {
    const saved = localStorage.getItem('changing.lang');
    return saved === 'en' ? 'en-US' : 'es-MX';
  } catch {
    return 'es-MX';
  }
}

/**
 * Cabeceras comunes de cualquier petición autenticada.
 *
 * También las usa la descarga del QR y el flujo SSE, porque `<img src>` y
 * `EventSource` no permiten enviar cabeceras personalizadas. El QR se pide
 * como blob y la asistencia en vivo con `fetch` + ReadableStream.
 */
function buildHeaders(extra?: HeadersInit): Record<string, string> {
  const token = getToken();

  return {
    'Content-Type': 'application/json',
    'x-api-key': API_KEY,
    // El navegador prohíbe sobrescribir `user-agent`; Chrome lo ignora y
    // envía el suyo. Por eso la credencial viaja en `x-user-agent` y el
    // backend acepta cualquiera de las dos cabeceras.
    'x-user-agent': USER_AGENT,
    'Accept-Language': currentLangHeader(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra as Record<string, string> | undefined),
  };
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: buildHeaders(init.headers),
    });

    // 204 no trae cuerpo.
    if (response.status === 204) return undefined as T;

    const payload = await response.json().catch(() => null);

    if (!response.ok || payload?.ok === false) {
      const err = payload?.error as ApiErrorPayload | undefined;
      throw new ApiError(
        response.status,
        err?.code ?? 'UNKNOWN',
        err?.message ?? 'Error al comunicarse con el servidor.',
        err?.details,
      );
    }

    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    if ((error as Error).name === 'AbortError') {
      throw new ApiError(408, 'TIMEOUT', 'El servidor tardó demasiado en responder.');
    }

    throw new ApiError(
      0,
      'NETWORK',
      'No se pudo conectar con el servidor. Revisa tu conexión.',
    );
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

/**
 * Sube un FormData autenticado.
 *
 * No usa `request` porque el navegador debe generar el boundary de
 * multipart/form-data; si se fija `Content-Type: application/json` el archivo
 * nunca llega correctamente al backend.
 */
export async function apiUpload<T>(
  path: string,
  body: FormData,
  timeoutMs = 60_000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const token = getToken();
  const headers: Record<string, string> = {
    'x-api-key': API_KEY,
    'x-user-agent': USER_AGENT,
    'Accept-Language': currentLangHeader(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      body,
      signal: controller.signal,
      headers,
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.ok === false) {
      const err = payload?.error as ApiErrorPayload | undefined;
      throw new ApiError(
        response.status,
        err?.code ?? 'UNKNOWN',
        err?.message ?? 'No se pudo subir el archivo.',
        err?.details,
      );
    }

    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if ((error as Error).name === 'AbortError') {
      throw new ApiError(408, 'TIMEOUT', 'La carga del archivo tardó demasiado.');
    }
    throw new ApiError(0, 'NETWORK', 'No se pudo conectar con el servidor.');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Descarga un recurso binario autenticado.
 * Se usa para el QR: una etiqueta <img src> no puede enviar `x-api-key`.
 */
export async function apiBlob(path: string, timeoutMs = 20_000): Promise<Blob> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const target = path.startsWith('http') ? path : `${BASE_URL}${path}`;
    const response = await fetch(target, {
      signal: controller.signal,
      headers: buildHeaders(),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      const err = payload?.error as ApiErrorPayload | undefined;
      throw new ApiError(
        response.status,
        err?.code ?? 'UNKNOWN',
        err?.message ?? 'No se pudo descargar el recurso.',
        err?.details,
      );
    }

    return await response.blob();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if ((error as Error).name === 'AbortError') {
      throw new ApiError(408, 'TIMEOUT', 'La descarga tardó demasiado.');
    }
    throw new ApiError(0, 'NETWORK', 'No se pudo conectar con el servidor.');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Consume un flujo SSE con `fetch`, que sí permite enviar las credenciales.
 * Cada bloque `data:` completo se entrega como texto a `onEvent`.
 */
export async function apiEventStream(
  path: string,
  options: { signal: AbortSignal; onEvent: (data: string) => void },
): Promise<void> {
  const response = await fetch(`${BASE_URL}${path}`, {
    signal: options.signal,
    headers: buildHeaders({ Accept: 'text/event-stream' }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const err = payload?.error as ApiErrorPayload | undefined;
    throw new ApiError(
      response.status,
      err?.code ?? 'UNKNOWN',
      err?.message ?? 'No se pudo abrir el flujo de actualizaciones.',
      err?.details,
    );
  }

  if (!response.body) {
    throw new ApiError(0, 'NETWORK', 'El navegador no soporta el flujo de actualizaciones.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (!options.signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf('\n\n');

      while (boundary >= 0) {
        const chunk = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);

        const dataLines: string[] = [];
        for (const line of chunk.split(/\r?\n/)) {
          if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
        }

        if (dataLines.length > 0) options.onEvent(dataLines.join('\n'));
        boundary = buffer.indexOf('\n\n');
      }
    }
  } finally {
    reader.releaseLock();
  }
}
