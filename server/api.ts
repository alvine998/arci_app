import { z } from 'zod';
import { categories, genders, profileFields } from '../app/domain';
import { POLICY_VERSION } from '../app/policies';
import type { Account, ProfileField, Survey } from '../app/domain';
import {
  accountFromSession,
  activityFor,
  completeProfile,
  earnedFor,
  findSurvey,
  findUserByEmail,
  ownedSurveys,
  publishedSurveys,
  revokeSession,
  storeResponse,
  storeSurvey,
  surveyResults,
  updateProfile,
} from './store';

import {
  authOptions,
  demoGoogle,
  googleCallback,
  pollGoogle,
  startGoogle,
} from './google';
import { ApiError, digest, json, read, text } from './http';
import { beginOtp, resendOtp, verifyOtp } from './otp';
import {
  getApplication,
  listApplications,
  reviewApplication,
  submitApplication,
} from './surveyor';

const credentials = z.object({
  email: z.email('Masukkan alamat email yang valid.').max(254).toLowerCase(),
  password: z
    .string()
    .min(8, 'Gunakan kata sandi minimal 8 karakter.')
    .max(128),
});
const signup = credentials.extend({ name: text(80) });
const challengeId = z.string().regex(/^[a-f0-9]{64}$/);
const phone = z
  .string()
  .trim()
  .max(30)
  .transform(value => {
    const compact = value.replace(/[\s()-]/g, '');
    return compact.startsWith('0') ? '+62' + compact.slice(1) : compact;
  })
  .refine(
    value => /^\+?[1-9]\d{7,14}$/.test(value),
    'Masukkan nomor ponsel yang valid, misalnya 081234567890.',
  )
  .transform(value => (value.startsWith('+') ? value : '+' + value));
const onboarding = z.object({
  name: text(80),
  phone,
  gender: z.enum(genders),
  privacyAccepted: z.literal(
    true,
    'Setujui Kebijakan Privasi untuk melanjutkan.',
  ),
  termsAccepted: z.literal(
    true,
    'Setujui Syarat dan Ketentuan untuk melanjutkan.',
  ),
  policyVersion: z.literal(
    POLICY_VERSION,
    'Muat ulang aplikasi untuk melihat ketentuan terbaru.',
  ),
});

const questionSchema = z
  .object({
    prompt: text(240),
    type: z.enum(['choice', 'text']),
    options: z.array(text(120)).max(8),
  })
  .refine(
    value =>
      value.type === 'text'
        ? value.options.length === 0
        : value.options.length >= 2 &&
          new Set(value.options.map(option => option.toLowerCase())).size ===
            value.options.length,
    {
      message:
        'Setiap pertanyaan pilihan ganda harus memiliki setidaknya dua opsi yang berbeda.',
    },
  );
const draft = z.object({
  title: text(90),
  description: text(600),
  category: z.enum(categories),
  points: z.number().int().min(1).max(10000),
  questions: z.array(questionSchema).min(1).max(20),
  fields: z.array(z.enum(profileFields)).max(3),
});
const submission = z.object({
  answers: z.array(text(1500)).min(1).max(20),
  share: z.array(z.enum(profileFields)).max(3).default([]),
  city: z.string().trim().max(100).optional(),
});

function requestToken(request: Request) {
  return /^Bearer ([0-9a-f]{64})$/.exec(
    request.headers.get('Authorization') ?? '',
  )?.[1];
}
function accountFor(
  request: Request,
  access: 'session' | 'complete' | 'surveyor' = 'complete',
) {
  const token = requestToken(request);
  const account = token && accountFromSession(digest(token));
  if (!account) {
    throw new ApiError(401, 'Masuk untuk melanjutkan.');
  }
  if (access !== 'session' && !account.profileComplete) {
    throw new ApiError(
      403,
      'Lengkapi profil dan persetujuan untuk melanjutkan.',
    );
  }
  if (access === 'surveyor' && account.role === 'respondent') {
    throw new ApiError(
      403,
      'Akses pembuat survei memerlukan pengajuan yang telah disetujui.',
    );
  }
  return account;
}

async function register(request: Request) {
  const { name, email, password } = await read(request, signup);
  if (findUserByEmail(email)) {
    throw new ApiError(409, 'Alamat email ini sudah terdaftar.');
  }
  return json(
    await beginOtp({
      email,
      signupName: name,
      signupPassword: await Bun.password.hash(password),
    }),
    202,
  );
}

async function login(request: Request) {
  const { email, password } = await read(request, credentials);
  const row = findUserByEmail(email);
  if (!row?.password || !(await Bun.password.verify(password, row.password))) {
    throw new ApiError(
      401,
      'Periksa alamat email dan kata sandi Anda, lalu coba lagi.',
    );
  }
  return json(await beginOtp({ email, accountId: row.id }), 202);
}

async function createSurvey(request: Request) {
  const account = accountFor(request, 'surveyor');
  const input = await read(request, draft);
  const survey: Survey = {
    ...input,
    id: crypto.randomUUID(),
    publisher: account.role === 'company' ? account.company : account.name,
    fields: [...new Set(input.fields)],
    active: true,
    createdAt: new Date().toISOString(),
  };
  storeSurvey(survey, account.id);
  return json(survey, 201);
}

function recordResponse(
  surveyId: string,
  account: Account,
  input: z.infer<typeof submission>,
) {
  const earned = earnedFor(account.id, surveyId);
  if (earned) {
    return { item: earned, repeated: true };
  }
  const entry = findSurvey(surveyId);
  if (!entry?.survey.active) {
    throw new ApiError(404, 'Survei ini sudah ditutup.');
  }
  if (entry.ownerId === account.id) {
    throw new ApiError(
      403,
      'Pembuat survei tidak dapat menjawab surveinya sendiri.',
    );
  }
  const { survey } = entry;
  if (input.answers.length !== survey.questions.length) {
    throw new ApiError(400, 'Jawab semua pertanyaan sebelum mengirim jawaban.');
  }
  for (const [index, question] of survey.questions.entries()) {
    if (
      question.type === 'choice' &&
      !question.options.includes(input.answers[index])
    ) {
      throw new ApiError(400, 'Pilih salah satu opsi yang tersedia.');
    }
  }
  const profile: Partial<Record<ProfileField, string>> = {};
  for (const field of input.share) {
    if (!survey.fields.includes(field)) {
      throw new ApiError(400, 'Survei ini tidak meminta data profil tersebut.');
    }
    const value =
      field === 'city' ? input.city || account.city : account[field];
    if (!value) {
      throw new ApiError(400, 'Isi nama kota jika Anda ingin membagikannya.');
    }
    profile[field] = value;
  }
  return storeResponse(survey, account.id, {
    id: crypto.randomUUID(),
    answers: input.answers,
    profile,
    points: survey.points,
    createdAt: new Date().toISOString(),
  });
}

export async function handleApi(request: Request, path: string) {
  try {
    const route = `${request.method} ${path}`;
    switch (route) {
      case 'GET /api/health':
        return json({ status: 'ok' });
      case 'POST /api/register':
        return await register(request);
      case 'POST /api/login':
        return await login(request);
      case 'GET /api/auth/options':
        return json(authOptions);
      case 'POST /api/auth/otp/verify': {
        const input = await read(
          request,
          z.object({
            challengeId,
            code: z.string().regex(/^\d{6}$/, 'Masukkan 6 digit kode OTP.'),
          }),
        );
        return json(verifyOtp(input.challengeId, input.code));
      }
      case 'POST /api/auth/otp/resend': {
        const input = await read(request, z.object({ challengeId }));
        return json(await resendOtp(input.challengeId), 202);
      }
      case 'POST /api/auth/google/start':
        return json(startGoogle());
      case 'GET /api/auth/google/callback':
        return await googleCallback(request);
      case 'POST /api/auth/google/status': {
        const input = await read(request, z.object({ pollToken: challengeId }));
        return json(pollGoogle(input.pollToken));
      }
      case 'POST /api/auth/google/demo':
        return json(await demoGoogle(), 202);
      case 'POST /api/logout': {
        const token = requestToken(request);
        if (token) {
          revokeSession(digest(token));
        }
        return json({ ok: true });
      }
      case 'GET /api/account':
        return json(accountFor(request, 'session'));
      case 'PUT /api/account/onboarding': {
        const account = accountFor(request, 'session');
        const {
          name,
          phone: phoneNumber,
          gender,
        } = await read(request, onboarding);
        return json(
          completeProfile(account.id, { name, phone: phoneNumber, gender }),
        );
      }
      case 'PATCH /api/account': {
        const account = accountFor(request);
        const input = await read(
          request,
          z.object({ name: text(80), city: z.string().trim().max(100) }),
        );
        return json(updateProfile(account.id, input));
      }
      case 'GET /api/surveys':
        return json(publishedSurveys());
      case 'GET /api/activity':
        return json(activityFor(accountFor(request).id));
      case 'GET /api/surveyor/application':
        return json(getApplication(accountFor(request)));
      case 'POST /api/surveyor/application':
        return json(await submitApplication(request, accountFor(request)), 201);
      case 'GET /api/review/applications':
        return json(listApplications(accountFor(request)));
      case 'GET /api/studio':
        return json(ownedSurveys(accountFor(request, 'surveyor').id));
      case 'POST /api/studio':
        return await createSurvey(request);
    }
    const responsePath = /^\/api\/surveys\/([\w-]+)\/responses$/.exec(path);
    if (responsePath && request.method === 'POST') {
      const account = accountFor(request);
      const input = await read(request, submission);
      const { item, repeated } = recordResponse(
        responsePath[1],
        account,
        input,
      );
      return json(item, repeated ? 200 : 201);
    }
    const decisionPath = /^\/api\/review\/applications\/([\w-]+)$/.exec(path);
    if (decisionPath && request.method === 'PATCH') {
      return json(
        await reviewApplication(request, accountFor(request), decisionPath[1]),
      );
    }
    const studioPath = /^\/api\/studio\/([\w-]+)$/.exec(path);
    if (
      studioPath &&
      (request.method === 'GET' || request.method === 'PATCH')
    ) {
      const account = accountFor(request, 'surveyor');
      const entry = findSurvey(studioPath[1]);
      if (!entry || entry.ownerId !== account.id) {
        throw new ApiError(404, 'Survei tidak ditemukan.');
      }
      if (request.method === 'PATCH') {
        const { active } = await read(
          request,
          z.object({ active: z.boolean() }),
        );
        entry.survey = { ...entry.survey, active };
        return json(entry.survey);
      }
      return json(surveyResults(entry.survey));
    }
    throw new ApiError(404, 'Alamat API tidak ditemukan.');
  } catch (error) {
    if (error instanceof ApiError) {
      return json({ error: error.message }, error.status);
    }
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      return json({ error: issue.message, field: issue.path.join('.') }, 400);
    }
    console.error(error);
    return json({ error: 'Terjadi kesalahan. Coba lagi.' }, 500);
  }
}
