import { z } from 'zod';
import type { Account, SurveyorApplication } from '../app/domain';
import { approveSurveyor, getAccount, surveyorApplications } from './store';
import { ApiError, read, text } from './http';

const submission = z
  .object({
    kind: z.enum(['individual', 'company']),
    fullName: text(100),
    company: z.string().trim().max(120).default(''),
    registrationNumber: z.string().trim().max(64).default(''),
    referenceUrl: z
      .url()
      .startsWith(
        'https://',
        'Gunakan tautan profil atau situs yang dimulai dengan https://.',
      )
      .max(300),
    purpose: text(600),
  })
  .superRefine((input, context) => {
    if (input.kind === 'company' && !input.company) {
      context.addIssue({
        code: 'custom',
        path: ['company'],
        message: 'Masukkan nama resmi perusahaan.',
      });
    }
    if (input.kind === 'company' && !input.registrationNumber) {
      context.addIssue({
        code: 'custom',
        path: ['registrationNumber'],
        message: 'Masukkan nomor registrasi usaha.',
      });
    }
  });
const review = z
  .object({
    status: z.enum(['approved', 'rejected']),
    note: z.string().trim().max(400).default(''),
  })
  .refine(input => input.status !== 'rejected' || Boolean(input.note), {
    path: ['note'],
    message: 'Masukkan alasan penolakan.',
  });

function publicApplication(
  entry: NonNullable<ReturnType<typeof surveyorApplications.get>>,
): SurveyorApplication {
  const application = { ...entry };
  delete application.reviewerId;
  return application;
}

export function getApplication(account: Account) {
  const entry = surveyorApplications.get(account.id);
  return { application: entry ? publicApplication(entry) : null };
}

export async function submitApplication(request: Request, account: Account) {
  const input = await read(request, submission);
  if (getAccount(account.id)?.role !== 'respondent') {
    throw new ApiError(409, 'Akses pembuat survei sudah aktif.');
  }
  const existing = surveyorApplications.get(account.id);
  if (existing && existing.status !== 'rejected') {
    throw new ApiError(409, 'Pengajuan Anda sudah masuk dan sedang ditinjau.');
  }
  const item: SurveyorApplication = {
    userId: account.id,
    email: account.email,
    ...input,
    company: input.kind === 'company' ? input.company : '',
    registrationNumber:
      input.kind === 'company' ? input.registrationNumber : '',
    status: 'pending',
    reviewNote: '',
    submittedAt: new Date().toISOString(),
    reviewedAt: null,
  };
  surveyorApplications.set(account.id, item);
  return item;
}

function requireReviewer(account: Account) {
  if (!account.canReview) {
    throw new ApiError(403, 'Halaman ini hanya untuk peninjau.');
  }
}

export function listApplications(account: Account) {
  requireReviewer(account);
  return Array.from(surveyorApplications.values())
    .sort(
      (left, right) =>
        Number(right.status === 'pending') -
          Number(left.status === 'pending') ||
        right.submittedAt.localeCompare(left.submittedAt),
    )
    .map(publicApplication);
}

export async function reviewApplication(
  request: Request,
  reviewer: Account,
  userId: string,
) {
  requireReviewer(reviewer);
  const input = await read(request, review);
  if (reviewer.id === userId) {
    throw new ApiError(
      403,
      'Peninjau tidak dapat memproses pengajuannya sendiri.',
    );
  }
  const entry = surveyorApplications.get(userId);
  if (!entry || entry.status !== 'pending') {
    throw new ApiError(
      409,
      'Pengajuan ini sudah diproses atau tidak tersedia.',
    );
  }
  const reviewed = {
    ...entry,
    status: input.status,
    reviewNote: input.note,
    reviewedAt: new Date().toISOString(),
    reviewerId: reviewer.id,
  };
  surveyorApplications.set(userId, reviewed);
  if (reviewed.status === 'approved') {
    approveSurveyor(userId, reviewed.kind, reviewed.company);
  }
  return publicApplication(reviewed);
}
