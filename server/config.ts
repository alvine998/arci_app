export const demoMode = Bun.env.ARCI_DEMO !== '0';
export const demoPassword = 'ContohArci2468';
export const demoCode = '123123';
export const demoReviewer = 'peninjau@arci.test';
export const demoLoginEmail = 'demo@arci.institute';
export const demoLoginPassword = 'demo1234';
const reviewers = new Set(
  (Bun.env.ARCI_REVIEWER_EMAILS ?? '')
    .split(',')
    .map(email => email.trim().toLowerCase())
    .filter(Boolean),
);
if (demoMode) {
  reviewers.add(demoReviewer);
}
export const canReview = (email: string) => reviewers.has(email);
