import { createHash } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import type { GoogleStart, GoogleStatus, OtpChallenge } from '../app/domain';
import { demoMode } from './config';
import { findUserByEmail, findUserByGoogleSubject } from './store';
import { ApiError, digest } from './http';
import { beginOtp, randomToken } from './otp';

const id = Bun.env.ARCI_GOOGLE_CLIENT_ID;
const secret = Bun.env.ARCI_GOOGLE_CLIENT_SECRET;
const redirect = Bun.env.ARCI_GOOGLE_REDIRECT_URI;
const keys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/oauth2/v3/certs'),
);
const flowLifetime = 5 * 60_000;
export const authOptions = {
  google: !demoMode && Boolean(id && secret && redirect),
  demo: demoMode,
};

type GoogleFlow = {
  pollHash: string;
  nonce: string;
  verifier: string;
  expires: number;
  claimed: boolean;
  result?: OtpChallenge | { error: string };
};

const flows = new Map<string, GoogleFlow>();

export function startGoogle(): GoogleStart {
  if (demoMode || !id || !secret || !redirect) {
    throw new ApiError(503, 'Masuk dengan Google belum dikonfigurasi.');
  }
  const state = randomToken();
  const pollToken = randomToken();
  const nonce = randomToken();
  const verifier = randomToken();
  const now = Date.now();
  for (const [key, value] of flows) {
    if (value.expires <= now) {
      flows.delete(key);
    }
  }
  flows.set(digest(state), {
    pollHash: digest(pollToken),
    nonce,
    verifier,
    expires: now + flowLifetime,
    claimed: false,
  });
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: id,
    redirect_uri: redirect,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return { url: url.toString(), pollToken };
}

const googleEmail = z.email().max(254);
const tokenResult = z.object({ id_token: z.string() });

function completion(accepted: boolean) {
  const title = accepted
    ? 'Verifikasi Google selesai'
    : 'Masuk dengan Google gagal';
  const detail = accepted
    ? 'Kembali ke Arci dan masukkan kode OTP yang dikirim ke email Anda.'
    : 'Kembali ke Arci untuk mencoba lagi.';
  return new Response(
    `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${title}</title><style>body{font:1rem system-ui;color:#221934;background:#faf9fd;max-width:35rem;margin:4rem auto;padding:0 1.25rem}</style>
    <h1>${title}</h1><p>${detail}</p></html>`,
    {
      status: accepted ? 200 : 400,
      headers: {
        'Content-Type': 'text/html;charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      },
    },
  );
}

export async function googleCallback(request: Request) {
  const params = new URL(request.url).searchParams;
  const state = params.get('state') ?? '';
  const code = params.get('code');
  if (
    demoMode ||
    !id ||
    !secret ||
    !redirect ||
    !/^[a-f0-9]{64}$/.test(state)
  ) {
    return completion(false);
  }
  const flow = flows.get(digest(state));
  if (!flow || flow.claimed || flow.expires <= Date.now()) {
    return completion(false);
  }
  flow.claimed = true;
  try {
    if (!code) {
      throw new ApiError(400, 'Masuk dengan Google dibatalkan.');
    }
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: id,
        client_secret: secret,
        redirect_uri: redirect,
        code,
        code_verifier: flow.verifier,
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      throw new ApiError(401, 'Kode Google tidak dapat diverifikasi.');
    }
    const { id_token } = tokenResult.parse(await response.json());
    const { payload } = await jwtVerify(id_token, keys, {
      audience: id,
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'iat', 'sub'],
    });
    const email = googleEmail.parse(payload.email).toLowerCase();
    const subject = payload.sub;
    if (
      !subject ||
      payload.email_verified !== true ||
      payload.nonce !== flow.nonce ||
      (payload.azp && payload.azp !== id)
    ) {
      throw new ApiError(401, 'Identitas Google tidak dapat diverifikasi.');
    }
    const linked = findUserByGoogleSubject(subject);
    const existing = findUserByEmail(email);
    if (
      !linked &&
      existing?.googleSubject &&
      existing.googleSubject !== subject
    ) {
      throw new ApiError(
        409,
        'Alamat email ini sudah dikaitkan dengan akun Google lain.',
      );
    }
    const challenge = await beginOtp({
      email: linked?.email ?? email,
      accountId: linked?.id ?? existing?.id,
      signupName:
        typeof payload.name === 'string'
          ? payload.name.trim().slice(0, 80)
          : '',
      googleSubject: subject,
    });
    flow.result = challenge;
    return completion(true);
  } catch (error) {
    const message =
      error instanceof ApiError
        ? error.message
        : 'Masuk dengan Google gagal. Coba lagi.';
    flow.result = { error: message };
    return completion(false);
  }
}

export function pollGoogle(token: string): GoogleStatus {
  const hash = digest(token);
  const entry = Array.from(flows).find(([, flow]) => flow.pollHash === hash);
  if (!entry) {
    throw new ApiError(400, 'Sesi Google sudah habis. Coba lagi.');
  }
  const [stateHash, flow] = entry;
  if (flow.expires <= Date.now()) {
    flows.delete(stateHash);
    throw new ApiError(400, 'Sesi Google sudah habis. Coba lagi.');
  }
  if (!flow.result) {
    return { status: 'pending' };
  }
  flows.delete(stateHash);
  if ('error' in flow.result) {
    throw new ApiError(400, flow.result.error);
  }
  return { status: 'ready', challenge: flow.result };
}

export function demoGoogle() {
  if (!demoMode) {
    throw new ApiError(404, 'Simulasi Google hanya tersedia dalam mode demo.');
  }
  const email = 'google@arci.test';
  const account = findUserByEmail(email);
  return beginOtp({
    email,
    accountId: account?.id,
    signupName: 'Dewi Contoh',
    googleSubject: 'demo-google-dewi',
  });
}
