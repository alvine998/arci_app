import { expect, spyOn, test } from 'bun:test';
import { POLICY_VERSION } from '../app/policies';
import type { Account, OtpChallenge } from '../app/domain';

Bun.env.ARCI_DEMO = '1';
const { handleApi } = await import('./api');
const { findUserByEmail } = await import('./store');
const { loadDemoData } = await import('./demo');

async function request<T = unknown>(
  method: string,
  path: string,
  status: number,
  body?: unknown,
  token?: string,
) {
  const route = `/api${path}`;
  const result = await handleApi(
    new Request(`http://localhost${route}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    route,
  );
  expect(result.status).toBe(status);
  return (await result.json()) as T;
}

type Session = { token: string; account: Account };
const profile = {
  name: 'Ratna Uji',
  phone: '0812 3456 7890',
  gender: 'female',
  privacyAccepted: true,
  termsAccepted: true,
  policyVersion: POLICY_VERSION,
};

test('registrasi memerlukan OTP dan profil, lalu akses pembuat survei memerlukan persetujuan', async () => {
  await loadDemoData();
  const registration = await request<OtpChallenge>('POST', '/register', 202, {
    name: profile.name,
    email: 'ratna@arci.test',
    password: 'ContohSandi2468',
    role: 'company',
  });
  expect(registration.demoCode).toBe('123123');
  expect(findUserByEmail('ratna@arci.test')).toBeUndefined();
  await request('POST', '/auth/otp/verify', 401, {
    challengeId: registration.challengeId,
    code: '654321',
  });
  await request('POST', '/auth/otp/resend', 429, {
    challengeId: registration.challengeId,
  });
  const otp = { challengeId: registration.challengeId, code: '123123' };
  const respondent = await request<Session>(
    'POST',
    '/auth/otp/verify',
    200,
    otp,
  );
  expect(respondent.account.role).toBe('respondent');
  await request('POST', '/auth/otp/verify', 401, otp);
  await request('GET', '/activity', 403, undefined, respondent.token);
  await request(
    'PUT',
    '/account/onboarding',
    400,
    { ...profile, termsAccepted: false },
    respondent.token,
  );
  const account = await request<Account>(
    'PUT',
    '/account/onboarding',
    200,
    profile,
    respondent.token,
  );
  expect(account.profileComplete).toBe(true);
  expect(account.phone).toBe('+6281234567890');
  await request('GET', '/activity', 200, undefined, respondent.token);

  const application = {
    kind: 'company',
    fullName: profile.name,
    company: 'Usaha Uji',
    registrationNumber: 'UJI-123',
    referenceUrl: 'https://example.org',
    purpose: 'Survei lingkungan tempat tinggal.',
  };
  await request(
    'POST',
    '/surveyor/application',
    400,
    { ...application, registrationNumber: '' },
    respondent.token,
  );
  await request(
    'POST',
    '/surveyor/application',
    201,
    application,
    respondent.token,
  );
  await request(
    'POST',
    '/surveyor/application',
    409,
    application,
    respondent.token,
  );
  await request('GET', '/studio', 403, undefined, respondent.token);
  await request(
    'PATCH',
    `/review/applications/${account.id}`,
    403,
    { status: 'approved' },
    respondent.token,
  );

  const challenge = await request<OtpChallenge>('POST', '/login', 202, {
    email: 'peninjau@arci.test',
    password: 'ContohArci2468',
  });
  const reviewer = await request<Session>('POST', '/auth/otp/verify', 200, {
    challengeId: challenge.challengeId,
    code: '123123',
  });
  await request(
    'PATCH',
    `/review/applications/${account.id}`,
    400,
    { status: 'rejected' },
    reviewer.token,
  );
  await request(
    'PATCH',
    `/review/applications/${account.id}`,
    200,
    { status: 'rejected', note: 'Periksa NIB.' },
    reviewer.token,
  );
  await request(
    'POST',
    '/surveyor/application',
    201,
    application,
    respondent.token,
  );
  await request(
    'PATCH',
    `/review/applications/${account.id}`,
    200,
    { status: 'approved' },
    reviewer.token,
  );
  await request(
    'PATCH',
    `/review/applications/${account.id}`,
    409,
    { status: 'approved' },
    reviewer.token,
  );
  const approved = await request<Account>(
    'GET',
    '/account',
    200,
    undefined,
    respondent.token,
  );
  expect(approved.role).toBe('company');
  const poll = await request<{ id: string; publisher: string }>(
    'POST',
    '/studio',
    201,
    {
      title: 'Uji survei perusahaan',
      description: 'Contoh survei setelah persetujuan.',
      points: 20,
      category: 'Community',
      fields: [],
      questions: [
        {
          prompt: 'Pilih jawaban',
          type: 'choice',
          options: ['Pertama', 'Kedua'],
        },
      ],
    },
    respondent.token,
  );
  expect(poll.publisher).toBe('Usaha Uji');
  await request(
    'POST',
    `/surveys/${poll.id}/responses`,
    403,
    { answers: ['Pertama'] },
    respondent.token,
  );
  await request(
    'POST',
    '/surveys/weekend/responses',
    201,
    { answers: ['Time outdoors'] },
    respondent.token,
  );
  await request(
    'POST',
    '/surveys/weekend/responses',
    200,
    { answers: ['A quiet day at home'] },
    respondent.token,
  );
  const activity = await request<{ points: number }[]>(
    'GET',
    '/activity',
    200,
    undefined,
    respondent.token,
  );
  expect(activity).toHaveLength(1);
  expect(activity[0].points).toBe(60);
});

test('simulasi Google meminta OTP dan kelengkapan profil', async () => {
  const challenge = await request<OtpChallenge>(
    'POST',
    '/auth/google/demo',
    202,
  );
  const otp = { challengeId: challenge.challengeId, code: '000000' };
  for (let index = 0; index < 5; index++) {
    await request('POST', '/auth/otp/verify', 401, otp);
  }
  await request('POST', '/auth/otp/verify', 401, { ...otp, code: '123123' });
  const clock = spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
  try {
    await request('POST', '/auth/otp/resend', 202, {
      challengeId: challenge.challengeId,
    });
  } finally {
    clock.mockRestore();
  }
  const session = await request<Session>('POST', '/auth/otp/verify', 200, {
    ...otp,
    code: '123123',
  });
  expect(session.account.profileComplete).toBe(false);
  expect(session.account.role).toBe('respondent');
  await request(
    'POST',
    '/surveys/weekend/responses',
    403,
    { answers: ['Time outdoors'] },
    session.token,
  );
});

test('pendaftaran demo memakai kode dummy tanpa perlu layanan email', async () => {
  const challenge = await request<OtpChallenge>('POST', '/register', 202, {
    name: 'Responden Contoh',
    email: 'responden-baru@example.com',
    password: 'ContohSandi2468',
  });
  expect(challenge.demoCode).toBe('123123');
  const session = await request<Session>('POST', '/auth/otp/verify', 200, {
    challengeId: challenge.challengeId,
    code: '123123',
  });
  expect(session.account.email).toBe('responden-baru@example.com');
});

test('akun demo arci.institute masuk dengan kata sandi dan OTP statis', async () => {
  const challenge = await request<OtpChallenge>('POST', '/login', 202, {
    email: 'demo@arci.institute',
    password: 'demo1234',
  });
  expect(challenge.demoCode).toBe('123123');
  const session = await request<Session>('POST', '/auth/otp/verify', 200, {
    challengeId: challenge.challengeId,
    code: '123123',
  });
  expect(session.account.email).toBe('demo@arci.institute');
  expect(session.account.profileComplete).toBe(true);
});
