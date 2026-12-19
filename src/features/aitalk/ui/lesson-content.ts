import type { SpeakingTask } from './practice-studio';

export type Lesson = {
  label: string;
  path: string;
  title: string;
  intro: string;
  heading: string;
  guide: string;
  examples: string;
  tasks: (SpeakingTask & { focus: string; coaching: string; retry: string })[];
  review: string;
  tips: [string, string][];
  faq: [string, string][];
  source?: [string, string];
};
