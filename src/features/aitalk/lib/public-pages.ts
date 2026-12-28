import { resourcePages } from './resource-links';

// Public landing routes use the same locale handling in development and in the sitemap.
export const publicPages = [
  '/',
  '/free',
  '/ai-speaking-partner',
  '/ai-english-tutor',
  '/toefl-speaking-practice',
  '/ielts-speaking-practice',
  '/pricing',
  '/about',
  ...resourcePages,
];
