import { z } from 'zod';

// Only accept context, never a client-supplied transcript, identity or grade.
export const voiceContext = z.object({
  conversationMode: z.enum([
    'guided',
    'review',
    'topic_free',
    'completed_lesson_free',
  ]),
  lessonId: z.number().int().positive().optional(),
  planId: z.number().int().positive().optional(),
  locale: z.enum(['en', 'zh']),
  chatTopic: z.string().max(32000).optional(),
  teacherName: z.string().max(256).optional(),
  learnLanguage: z.string().max(100).optional(),
  nativeLanguage: z.string().max(100).optional(),
  topicKey: z.string().max(128).optional(),
  topicTitle: z.string().max(512).optional(),
  topicContext: z.string().max(4096).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      })
    )
    .max(99),
});
