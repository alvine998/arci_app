import { POLICY_VERSION } from '../app/policies';
import type { Gender, Role, Survey } from '../app/domain';
import {
  demoLoginEmail,
  demoLoginPassword,
  demoMode,
  demoPassword,
  demoReviewer,
} from './config';
import {
  addUser,
  findUserByEmail,
  storeResponse,
  storeSurvey,
  surveyorApplications,
} from './store';
import { seedSurveys } from './seed';

const example: Survey = {
  id: 'demo-transportasi',
  publisher: 'Ruang Kota Studio',
  title: 'Pilihan transportasi harian',
  description:
    'Contoh jajak pendapat tentang cara warga bepergian sehari-hari.',
  category: 'Community',
  points: 125,
  questions: [
    {
      prompt: 'Transportasi apa yang paling sering Anda gunakan?',
      type: 'choice',
      options: ['Angkutan umum', 'Kendaraan pribadi', 'Jalan kaki atau sepeda'],
    },
  ],
  fields: [],
  active: true,
  createdAt: '2026-01-05T08:00:00.000Z',
};

export async function loadDemoData() {
  if (Bun.env.ARCI_SEED !== '0') {
    for (const survey of seedSurveys) {
      storeSurvey(survey, null);
    }
  }
  if (!demoMode || findUserByEmail('responden@arci.test')) {
    return;
  }
  const password = await Bun.password.hash(demoPassword);
  const institutePassword = await Bun.password.hash(demoLoginPassword);
  const date = '2026-01-05T08:00:00.000Z';
  const profiles: {
    id: string;
    name: string;
    email: string;
    password?: string;
    role: Role;
    company: string;
    gender: Gender;
  }[] = [
    {
      id: 'demo-responden',
      name: 'Rani Contoh',
      email: 'responden@arci.test',
      role: 'respondent',
      company: '',
      gender: 'female',
    },
    {
      id: 'demo-individu',
      name: 'Bima Contoh',
      email: 'individu@arci.test',
      role: 'individual',
      company: '',
      gender: 'male',
    },
    {
      id: 'demo-perusahaan',
      name: 'Tari Contoh',
      email: 'perusahaan@arci.test',
      role: 'company',
      company: 'Ruang Kota Studio',
      gender: 'female',
    },
    {
      id: 'demo-pemohon',
      name: 'Nadia Contoh',
      email: 'pemohon@arci.test',
      role: 'respondent',
      company: '',
      gender: 'female',
    },
    {
      id: 'demo-peninjau',
      name: 'Peninjau Demo',
      email: demoReviewer,
      role: 'respondent',
      company: '',
      gender: 'male',
    },
    {
      id: 'demo-arci-institute',
      name: 'Demo Arci Institute',
      email: demoLoginEmail,
      password: institutePassword,
      role: 'respondent',
      company: '',
      gender: 'male',
    },
  ];
  for (const [index, profile] of profiles.entries()) {
    addUser({
      ...profile,
      password: profile.password ?? password,
      phone: `+6200000000${index}`,
      city: 'Jakarta',
      privacyVersion: POLICY_VERSION,
      termsVersion: POLICY_VERSION,
      consentedAt: date,
    });
  }

  surveyorApplications.set('demo-individu', {
    userId: 'demo-individu',
    email: 'individu@arci.test',
    kind: 'individual',
    fullName: 'Bima Contoh',
    company: '',
    registrationNumber: '',
    referenceUrl: 'https://example.org',
    purpose: 'Riset kegiatan lingkungan.',
    status: 'approved',
    reviewNote: '',
    submittedAt: date,
    reviewedAt: date,
    reviewerId: 'demo-peninjau',
  });
  surveyorApplications.set('demo-perusahaan', {
    userId: 'demo-perusahaan',
    email: 'perusahaan@arci.test',
    kind: 'company',
    fullName: 'Tari Contoh',
    company: 'Ruang Kota Studio',
    registrationNumber: 'DEMO-123',
    referenceUrl: 'https://example.org',
    purpose: 'Survei transportasi perkotaan.',
    status: 'approved',
    reviewNote: '',
    submittedAt: date,
    reviewedAt: date,
    reviewerId: 'demo-peninjau',
  });
  surveyorApplications.set('demo-pemohon', {
    userId: 'demo-pemohon',
    email: 'pemohon@arci.test',
    kind: 'individual',
    fullName: 'Nadia Contoh',
    company: '',
    registrationNumber: '',
    referenceUrl: 'https://example.org',
    purpose: 'Menyusun survei komunitas.',
    status: 'pending',
    reviewNote: '',
    submittedAt: date,
    reviewedAt: null,
  });
  storeSurvey(example, 'demo-perusahaan');
  storeResponse(example, 'demo-responden', {
    id: 'demo-jawaban',
    answers: ['Angkutan umum'],
    profile: {},
    points: example.points,
    createdAt: date,
  });
}
