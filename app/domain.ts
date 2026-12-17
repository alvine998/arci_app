export const categories = [
  'Lifestyle',
  'Technology',
  'Food & Drink',
  'Shopping',
  'Community',
] as const;

export const profileFields = ['name', 'email', 'city'] as const;
export const profileLabels = {
  name: 'Nama lengkap',
  email: 'Alamat email',
  city: 'Kota',
};

export type Category = (typeof categories)[number];
export const categoryLabels: Record<Category, string> = {
  Lifestyle: 'Gaya hidup',
  Technology: 'Teknologi',
  'Food & Drink': 'Makanan dan minuman',
  Shopping: 'Belanja',
  Community: 'Komunitas',
};

export type ProfileField = (typeof profileFields)[number];
export type SurveyorKind = 'individual' | 'company';
export type Role = 'respondent' | SurveyorKind;
export const genders = [
  'female',
  'male',
  'other',
  'prefer_not_to_say',
] as const;
export type Gender = (typeof genders)[number];

export type OtpChallenge = {
  challengeId: string;
  emailHint: string;
  resendAfter: number;
  demoCode?: string;
};
export type GoogleStart = { url: string; pollToken: string };
export type GoogleStatus =
  | { status: 'pending' }
  | { status: 'ready'; challenge: OtpChallenge };

export type SurveyorApplication = {
  userId: string;
  email: string;
  kind: SurveyorKind;
  fullName: string;
  company: string;
  registrationNumber: string;
  referenceUrl: string;
  purpose: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote: string;
  submittedAt: string;
  reviewedAt: string | null;
};

export type Account = {
  id: string;
  name: string;
  email: string;
  role: Role;
  company: string;
  city: string;
  phone: string;
  gender: Gender | '';
  profileComplete: boolean;
  canReview: boolean;
};

export type Question = {
  prompt: string;
  type: 'choice' | 'text';
  options: string[];
  optionLabels?: string[];
};

export type SurveyDraft = {
  title: string;
  description: string;
  category: Category;
  points: number;
  questions: Question[];
  fields: ProfileField[];
};

export type Survey = SurveyDraft & {
  id: string;
  publisher: string;
  active: boolean;
  createdAt: string;
};

export type StudioSurvey = Survey & { responseCount: number };

export type Activity = {
  id: string;
  surveyId: string;
  title: string;
  points: number;
  createdAt: string;
}[];

export type SurveyResults = {
  survey: Survey;
  submissions: {
    id: string;
    answers: string[];
    profile: Partial<Record<ProfileField, string>>;
    createdAt: string;
  }[];
};

export function minutesFor(survey: Survey) {
  const questionSeconds = survey.questions.reduce(
    (total, question) => total + (question.type === 'text' ? 45 : 25),
    0,
  );
  return Math.max(
    1,
    Math.ceil((questionSeconds + survey.fields.length * 10) / 60),
  );
}
