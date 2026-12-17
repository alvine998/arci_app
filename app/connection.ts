import { apiOrigin, canConfigureServer, tokenStorage } from './platform';

const originKey = 'arci.server.v1';
let activeOrigin: string = apiOrigin;

export function getServerOrigin() {
  return activeOrigin;
}

export function getSessionKey() {
  const sessionKey = 'arci.session.v1';
  return canConfigureServer ? `${sessionKey}:${activeOrigin}` : sessionKey;
}

export async function restoreServerOrigin() {
  if (canConfigureServer) {
    activeOrigin = (await tokenStorage.getItem(originKey)) ?? apiOrigin;
  }
}

export async function saveServerOrigin(address: string) {
  const parsed = /^(https?):\/\/([a-z0-9.-]+)(?::([0-9]{1,5}))?\/?$/i.exec(
    address.trim(),
  );
  if (
    !parsed ||
    (parsed[3] && (Number(parsed[3]) < 1 || Number(parsed[3]) > 65535))
  ) {
    throw new Error(
      'Masukkan alamat server, termasuk http:// atau https:// dan nomor port.',
    );
  }

  const [, scheme, hostname, port] = parsed;
  const host = hostname.toLowerCase();
  if (scheme.toLowerCase() === 'http' && !isLocalAddress(host)) {
    throw new Error('Gunakan HTTPS untuk server di luar jaringan lokal Anda.');
  }
  const origin = `${scheme.toLowerCase()}://${host}${
    port ? `:${Number(port)}` : ''
  }`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`${origin}/api/health`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    const status = response.ok && (await response.json()).status;
    if (status !== 'ok') {
      throw new Error('Unexpected health response');
    }
  } catch {
    throw new Error(
      'Server Arci tidak dapat dihubungi. Periksa alamat dan pastikan server Bun sedang berjalan.',
    );
  } finally {
    clearTimeout(timeout);
  }
  await tokenStorage.setItem(originKey, origin);
}

function isLocalAddress(host: string) {
  if (host === 'localhost') {
    return true;
  }
  const octets = host.split('.');
  if (
    octets.length !== 4 ||
    octets.some(
      value => !/^(0|[1-9]\d{0,2})$/.test(value) || Number(value) > 255,
    )
  ) {
    return false;
  }
  const [first, second] = octets.map(Number);
  return (
    first === 10 ||
    first === 127 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168)
  );
}
