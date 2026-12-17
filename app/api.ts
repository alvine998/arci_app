import { getServerOrigin } from './connection';

const sessionExpiryListeners = new Set<(token: string) => void>();

export function onSessionExpired(listener: (token: string) => void) {
  sessionExpiryListeners.add(listener);
  return () => {
    sessionExpiryListeners.delete(listener);
  };
}

export class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  options: {
    token?: string;
    method?: string;
    body?: unknown;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${getServerOrigin()}/api${path}`, {
      method: options.method ?? 'GET',
      signal: options.signal,
      headers: {
        Accept: 'application/json',
        ...(options.body === undefined
          ? {}
          : { 'Content-Type': 'application/json' }),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new RequestError(
      0,
      'Arci tidak dapat dihubungi. Periksa koneksi Anda dan coba lagi.',
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    if (response.status === 401 && options.token) {
      for (const listener of sessionExpiryListeners) {
        listener(options.token);
      }
    }
    throw new RequestError(
      response.status,
      data?.error ?? 'Terjadi kesalahan. Coba lagi.',
    );
  }
  return data as T;
}

export function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Terjadi kesalahan. Coba lagi.';
}
