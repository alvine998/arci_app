import {
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import nodemailer from 'nodemailer';
import type { OtpChallenge } from '../app/domain';
import { demoCode, demoMode } from './config';
import { addUser, getAccount, linkGoogle, saveSession } from './store';
import { ApiError, digest } from './http';

const tenMinutes = 10 * 60_000;
const resendDelay = 60_000;
const hour = 60 * 60_000;
const otpSecret = Bun.env.ARCI_OTP_SECRET || randomBytes(32).toString('hex');
const smtpAddress =
  !demoMode && Bun.env.ARCI_SMTP_URL && new URL(Bun.env.ARCI_SMTP_URL);
if (smtpAddress && !['smtp:', 'smtps:'].includes(smtpAddress.protocol)) {
  throw new Error('ARCI_SMTP_URL harus menggunakan smtp:// atau smtps://.');
}
const smtp =
  smtpAddress && Bun.env.ARCI_OTP_FROM
    ? nodemailer.createTransport({
        host: smtpAddress.hostname,
        port: Number(
          smtpAddress.port || (smtpAddress.protocol === 'smtps:' ? 465 : 587),
        ),
        secure: smtpAddress.protocol === 'smtps:',
        requireTLS:
          smtpAddress.protocol === 'smtp:' &&
          !['localhost', '127.0.0.1', '[::1]'].includes(smtpAddress.hostname),
        auth: smtpAddress.username
          ? {
              user: decodeURIComponent(smtpAddress.username),
              pass: decodeURIComponent(smtpAddress.password),
            }
          : undefined,
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 12_000,
      })
    : null;

type OtpTarget = {
  email: string;
  accountId?: string;
  signupName?: string;
  signupPassword?: string;
  googleSubject?: string;
};

type PendingOtp = {
  target: OtpTarget;
  codeHash: string;
  expires: number;
  attempts: number;
};

const challenges = new Map<string, PendingOtp>();
const deliveries = new Map<string, number[]>();

export const randomToken = () => randomBytes(32).toString('hex');

function otpDigest(id: string, code: string) {
  return createHmac('sha256', otpSecret).update(`${id}:${code}`).digest('hex');
}

async function sendCode(email: string, code: string) {
  if (demoMode) {
    return;
  }
  if (!smtp) {
    throw new ApiError(
      503,
      'Pengiriman OTP melalui email belum dikonfigurasi.',
    );
  }
  try {
    await smtp.sendMail({
      from: Bun.env.ARCI_OTP_FROM,
      to: email,
      subject: 'Kode masuk Arci',
      text: `Kode OTP Arci Anda ${code}. Kode berlaku selama 10 menit. Abaikan pesan ini jika Anda tidak meminta kode.`,
    });
  } catch {
    throw new ApiError(
      503,
      'Kode OTP gagal dikirim. Coba lagi dalam satu menit.',
    );
  }
}

function reserveDelivery(id: string, target: OtpTarget, code: string) {
  const now = Date.now();
  for (const [email, timestamps] of deliveries) {
    const recent = timestamps.filter(timestamp => timestamp > now - hour);
    if (recent.length) {
      deliveries.set(email, recent);
    } else {
      deliveries.delete(email);
    }
  }
  const recent = deliveries.get(target.email) ?? [];
  const latest = recent[recent.length - 1];
  if (
    recent.length >= 5 ||
    (latest !== undefined && now - latest < resendDelay)
  ) {
    throw new ApiError(
      429,
      'Tunggu satu menit untuk meminta kode baru. Maksimal lima pengiriman per jam.',
    );
  }
  deliveries.set(target.email, [...recent, now]);
  for (const [key, entry] of challenges) {
    if (entry.expires <= now - hour || entry.target.email === target.email) {
      challenges.delete(key);
    }
  }
  challenges.set(id, {
    target,
    codeHash: otpDigest(id, code),
    expires: now + tenMinutes,
    attempts: 5,
  });
}

async function deliver(id: string, target: OtpTarget): Promise<OtpChallenge> {
  if (!demoMode && !smtp) {
    throw new ApiError(
      503,
      'Pengiriman OTP melalui email belum dikonfigurasi.',
    );
  }
  const code = demoMode
    ? demoCode
    : String(randomInt(0, 1_000_000)).padStart(6, '0');
  reserveDelivery(id, target, code);
  await sendCode(target.email, code);
  const [local, domain] = target.email.split('@');
  return {
    challengeId: id,
    emailHint: `${local.slice(0, 2)}•••@${domain}`,
    resendAfter: resendDelay / 1000,
    ...(demoMode ? { demoCode } : {}),
  };
}

export function beginOtp(target: OtpTarget) {
  return deliver(randomToken(), target);
}

export function resendOtp(id: string) {
  const previous = challenges.get(id);
  if (!previous || previous.expires <= Date.now() - hour) {
    throw new ApiError(
      410,
      'Sesi verifikasi habis. Masuk kembali untuk meminta kode baru.',
    );
  }
  return deliver(id, previous.target);
}

function consumeOtp(id: string, code: string) {
  const pending = challenges.get(id);
  if (!pending || pending.expires <= Date.now() || pending.attempts <= 0) {
    return null;
  }
  if (
    !timingSafeEqual(
      Buffer.from(pending.codeHash, 'hex'),
      Buffer.from(otpDigest(id, code), 'hex'),
    )
  ) {
    pending.attempts -= 1;
    return null;
  }
  challenges.delete(id);
  const { target } = pending;
  let accountId = target.accountId;
  if (!accountId) {
    const added = addUser({
      email: target.email,
      name: target.signupName ?? '',
      password: target.signupPassword ?? '',
      googleSubject: target.googleSubject ?? null,
    });
    accountId = added?.id;
  } else if (
    target.googleSubject &&
    !linkGoogle(accountId, target.googleSubject)
  ) {
    return null;
  }
  const account = accountId && getAccount(accountId);
  if (!account) {
    return null;
  }
  const token = randomToken();
  saveSession(digest(token), {
    userId: account.id,
    expires: Date.now() + 30 * 24 * hour,
  });
  return { token, account };
}

export function verifyOtp(id: string, code: string) {
  const session = consumeOtp(id, code);
  if (!session) {
    throw new ApiError(
      401,
      'Kode OTP salah atau sudah tidak berlaku. Periksa kode atau minta kode baru.',
    );
  }
  return session;
}
