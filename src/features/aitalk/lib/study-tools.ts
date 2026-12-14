import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

export const studyRequest = z.discriminatedUnion('tool', [
  z.object({
    tool: z.literal('dictionary'),
    text: z.string().trim().min(1).max(100),
  }),
  z.object({
    tool: z.literal('translate'),
    text: z.string().trim().min(1).max(4000),
    toLearning: z.boolean(),
  }),
]);
export type StudyRequest = z.infer<typeof studyRequest>;
export type Languages = { learn: string; native: string };
export type Word = {
  id: number;
  word: string;
  phonetic: string | null;
  target_meaning: string | null;
  sentence: string | null;
  target_sentence: string | null;
  target_language: string | null;
  language: string;
};
export type LookupWord = Omit<Word, 'id'> & { id: number | null };
export type SavedItem = {
  id: number;
  type: '0' | '1';
  language: string;
  word: Word;
};
export const wordColumns =
  'id,word,phonetic,target_meaning,sentence,target_sentence,target_language,language';

export function completionBody(
  input: StudyRequest,
  { learn, native }: Languages
) {
  const reverse = input.tool === 'translate' && input.toLearning;
  const prompt = input.tool === 'dictionary' ? 180 : 167;
  return {
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: JSON.stringify({
          prompt_id: prompt,
          chat_type: prompt,
          params: {
            name: 'AITalk',
            auto_send: '0',
            LearnLanguage: reverse ? native : learn,
            NativeLanguage: reverse ? learn : native,
          },
        }),
      },
      { role: 'user', content: input.text },
    ],
  };
}

export function parseDefinition(content: string) {
  const value = z.record(z.string(), z.unknown()).parse(
    JSON.parse(
      content
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
    )
  );
  function field(...keys: string[]) {
    for (const key of keys) {
      const text = value[key];
      if (typeof text === 'string' && text.trim())
        return text.trim().slice(0, 2000);
    }
    return '';
  }
  const meaning = field('target_meaning', 'targetMeaning', 'meaning');
  if (!meaning) throw new Error('Missing definition');
  return {
    phonetic: field('phonetic'),
    target_meaning: meaning,
    sentence: field('sentence'),
    target_sentence: field('target_sentence', 'targetSentence'),
  };
}

export async function findWord(
  client: SupabaseClient,
  text: string,
  languages: Languages
) {
  const { data, error } = await client
    .from('word')
    .select(wordColumns)
    .eq('word', text)
    .eq('language', languages.learn)
    .eq('target_language', languages.native)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as Word | null;
}

// The app's unique index covers text alone. Never overwrite another language's
// definition or clear an existing dictionary entry when bookmarking a line.
export async function storeWord(
  client: SupabaseClient,
  text: string,
  languages: Languages,
  definition?: ReturnType<typeof parseDefinition>
) {
  const { error } = await client.from('word').upsert(
    {
      word: text,
      language: languages.learn,
      target_language: languages.native,
      ...(definition ?? {
        phonetic: '',
        target_meaning: '',
        sentence: '',
        target_sentence: '',
      }),
    },
    { onConflict: 'word', ignoreDuplicates: true }
  );
  if (error) throw error;
  const { data, error: readError } = await client
    .from('word')
    .select(wordColumns)
    .eq('word', text)
    .eq('language', languages.learn)
    .single();
  if (readError) throw readError;
  return data as Word;
}

export async function saveItem(
  client: SupabaseClient,
  userId: string,
  language: string,
  contentId: number,
  type: '0' | '1'
) {
  // Reuse existing keys, including those created by Flutter with lowercase UUIDs.
  const { data, error } = await client
    .from('collect')
    .select('user_id_content_id_type')
    .eq('user_id', userId)
    .eq('content_id', contentId)
    .eq('type', type)
    .order('status', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const appKey = [userId.toUpperCase(), contentId, type].join('_');
  const key =
    data?.user_id_content_id_type === appKey.toLowerCase()
      ? appKey.toLowerCase()
      : appKey;
  const { error: writeError } = await client
    .from('collect')
    .upsert(
      {
        user_id: userId,
        content_id: contentId,
        status: 1,
        type,
        language,
        user_id_content_id_type: key,
      },
      { onConflict: 'user_id_content_id_type' }
    )
    .select('id')
    .eq('user_id', userId)
    .single();
  if (writeError) throw writeError;
}
