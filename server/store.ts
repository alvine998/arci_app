import type {
  Account,
  Activity,
  Role,
  StudioSurvey,
  Survey,
  SurveyorApplication,
  SurveyResults,
} from '../app/domain';
import { POLICY_VERSION } from '../app/policies';
import { canReview } from './config';

type User = Omit<Account, 'profileComplete' | 'canReview'> & {
  password: string;
  googleSubject: string | null;
  privacyVersion: string;
  termsVersion: string;
  consentedAt: string | null;
};

type SurveyEntry = { survey: Survey; ownerId: string | null };
type ResponseEntry = SurveyResults['submissions'][number] & {
  points: number;
};
type Session = { userId: string; expires: number };

const users = new Map<string, User>();
const sessions = new Map<string, Session>();
const surveys = new Map<string, SurveyEntry>();
const responses = new Map<string, Map<string, ResponseEntry>>();
export const surveyorApplications = new Map<
  string,
  SurveyorApplication & { reviewerId?: string }
>();

export function findUserByEmail(email: string) {
  return Array.from(users.values()).find(user => user.email === email);
}

export function findUserByGoogleSubject(subject: string) {
  return Array.from(users.values()).find(
    user => user.googleSubject === subject,
  );
}

export function addUser(
  input: Pick<User, 'name' | 'email' | 'password'> &
    Partial<Omit<User, 'name' | 'email' | 'password'>>,
) {
  const user: User = {
    id: crypto.randomUUID(),
    role: 'respondent',
    company: '',
    city: '',
    phone: '',
    gender: '',
    googleSubject: null,
    privacyVersion: '',
    termsVersion: '',
    consentedAt: null,
    ...input,
  };
  if (
    users.has(user.id) ||
    findUserByEmail(user.email) ||
    (user.googleSubject && findUserByGoogleSubject(user.googleSubject))
  ) {
    return;
  }
  users.set(user.id, user);
  return user;
}

export function getAccount(id: string): Account | undefined {
  const user = users.get(id);
  if (!user) {
    return;
  }
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    company: user.company,
    city: user.city,
    phone: user.phone,
    gender: user.gender,
    profileComplete: Boolean(
      user.phone &&
        user.gender &&
        user.consentedAt &&
        user.privacyVersion === POLICY_VERSION &&
        user.termsVersion === POLICY_VERSION,
    ),
    canReview: canReview(user.email),
  };
}

export function updateProfile(
  id: string,
  changes: Pick<User, 'name' | 'city'>,
) {
  const user = users.get(id);
  if (user) {
    Object.assign(user, changes);
  }
  return getAccount(id);
}

export function completeProfile(
  id: string,
  details: Pick<User, 'name' | 'phone' | 'gender'>,
) {
  const user = users.get(id);
  if (user) {
    Object.assign(user, details, {
      privacyVersion: POLICY_VERSION,
      termsVersion: POLICY_VERSION,
      consentedAt: new Date().toISOString(),
    });
  }
  return getAccount(id);
}

export function approveSurveyor(
  id: string,
  role: Exclude<Role, 'respondent'>,
  company: string,
) {
  const user = users.get(id);
  if (user) {
    user.role = role;
    user.company = company;
  }
}

export function linkGoogle(id: string, subject: string) {
  const user = users.get(id);
  const existing = findUserByGoogleSubject(subject);
  if (
    !user ||
    (user.googleSubject && user.googleSubject !== subject) ||
    (existing && existing.id !== id)
  ) {
    return false;
  }
  user.googleSubject = subject;
  return true;
}

export function saveSession(tokenHash: string, session: Session) {
  const now = Date.now();
  for (const [key, value] of sessions) {
    if (value.expires <= now) {
      sessions.delete(key);
    }
  }
  sessions.set(tokenHash, session);
}

export function accountFromSession(tokenHash: string) {
  const session = sessions.get(tokenHash);
  if (session && session.expires > Date.now()) {
    return getAccount(session.userId);
  }
  sessions.delete(tokenHash);
}

export function revokeSession(tokenHash: string) {
  sessions.delete(tokenHash);
}

export function storeSurvey(survey: Survey, ownerId: string | null) {
  if (!surveys.has(survey.id)) {
    surveys.set(survey.id, { survey, ownerId });
  }
}

export function findSurvey(id: string) {
  return surveys.get(id);
}

function orderedSurveys() {
  return Array.from(surveys.values()).sort(
    (left, right) =>
      right.survey.createdAt.localeCompare(left.survey.createdAt) ||
      left.survey.id.localeCompare(right.survey.id),
  );
}

export function publishedSurveys() {
  return orderedSurveys()
    .filter(({ survey }) => survey.active)
    .map(({ survey }) => survey);
}

export function ownedSurveys(ownerId: string): StudioSurvey[] {
  return orderedSurveys()
    .filter(entry => entry.ownerId === ownerId)
    .map(({ survey }) => ({
      ...survey,
      responseCount: responses.get(survey.id)?.size ?? 0,
    }));
}

function activityItem(
  survey: Survey,
  response: ResponseEntry,
): Activity[number] {
  return {
    id: response.id,
    surveyId: survey.id,
    title: survey.title,
    points: response.points,
    createdAt: response.createdAt,
  };
}

export function earnedFor(userId: string, surveyId: string) {
  const survey = surveys.get(surveyId)?.survey;
  const response = responses.get(surveyId)?.get(userId);
  return survey && response ? activityItem(survey, response) : undefined;
}

// Check and write together so simultaneous requests cannot award points twice.
export function storeResponse(
  survey: Survey,
  userId: string,
  response: ResponseEntry,
) {
  const answers = responses.get(survey.id) ?? new Map<string, ResponseEntry>();
  const existing = answers.get(userId);
  if (existing) {
    return { item: activityItem(survey, existing), repeated: true };
  }
  answers.set(userId, response);
  responses.set(survey.id, answers);
  return { item: activityItem(survey, response), repeated: false };
}

export function activityFor(userId: string): Activity {
  const items: Activity = [];
  for (const [surveyId, entries] of responses) {
    const survey = surveys.get(surveyId)?.survey;
    const response = entries.get(userId);
    if (survey && response) {
      items.push(activityItem(survey, response));
    }
  }
  return items.sort((left, right) =>
    right.createdAt.localeCompare(left.createdAt),
  );
}

export function surveyResults(survey: Survey): SurveyResults {
  return {
    survey,
    submissions: Array.from(responses.get(survey.id)?.values() ?? [])
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .map(({ id, answers, profile, createdAt }) => ({
        id,
        answers,
        profile,
        createdAt,
      })),
  };
}
