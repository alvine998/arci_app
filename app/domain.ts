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
export const genders = ['female', 'male'] as const;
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

export const rewardCategories = [
  'Voucher',
  'E-Wallet',
  'Pulsa',
  'Merchandise',
  'Donation',
] as const;

export type RewardCategory = (typeof rewardCategories)[number];

export const rewardCategoryLabels: Record<RewardCategory, string> = {
  Voucher: 'Voucher',
  'E-Wallet': 'E-Wallet',
  Pulsa: 'Pulsa',
  Merchandise: 'Merchandise',
  Donation: 'Donasi',
};

export type RewardRuleType =
  | 'min_points'
  | 'min_surveys'
  | 'max_redemptions_per_day'
  | 'max_redemptions_per_reward'
  | 'cooldown_hours'
  | 'general';

export type RewardItem = {
  id: string;
  title: string;
  description: string;
  category: RewardCategory;
  pointsCost: number;
  stock: number | null;
  imageUrl: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type RewardRule = {
  id: string;
  title: string;
  description: string;
  ruleType: RewardRuleType;
  threshold: number | null;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type RedemptionStatus = 'pending' | 'fulfilled' | 'rejected';

export type RewardRedemption = {
  id: string;
  userId: string;
  rewardId: string | null;
  rewardTitle: string;
  rewardCategory: RewardCategory;
  pointsSpent: number;
  note: string;
  status: RedemptionStatus;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
};

export type RedeemResponse = {
  redemption: RewardRedemption;
  balance: number;
  reward: RewardItem;
};

export function calculateBalance(
  entries: Activity,
  redemptions: RewardRedemption[],
) {
  const earned = entries.reduce((sum, item) => sum + item.points, 0);
  const spent = redemptions.reduce(
    (sum, item) => (item.status === 'rejected' ? sum : sum + item.pointsSpent),
    0,
  );
  return {
    earned,
    spent,
    available: earned - spent,
  };
}
