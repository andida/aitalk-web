'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { getProfile, requireUser } from './data';
import { isQuotaExceeded, quotaResponse } from './lib/membership';
import {
  completionBody,
  findWord,
  parseDefinition,
  saveItem,
  storeWord,
  studyRequest,
  type LookupWord,
  type StudyRequest,
} from './lib/study-tools';
import { createAitalkServerClient } from './supabase/server';

type StudyResult =
  | { word: LookupWord }
  | { translation: string }
  | { error: string; code?: 'quota' };

async function studyContext() {
  const client = await createAitalkServerClient();
  const profile = await getProfile(client);
  if (!profile?.learn_language || !profile.native_language)
    throw new Error('Missing languages');
  return {
    client,
    userId: profile.user_id,
    languages: {
      learn: profile.learn_language,
      native: profile.native_language,
    },
  };
}

export async function studyAction(request: StudyRequest): Promise<StudyResult> {
  const parsed = studyRequest.safeParse(request);
  if (!parsed.success) return { error: 'Check the length of your text.' };
  const input = parsed.data;
  try {
    const { client, languages } = await studyContext();
    if (input.tool === 'dictionary') {
      const word = await findWord(client, input.text, languages);
      if (word?.target_meaning) return { word };
    }
    const { data, error } = await client.functions.invoke(
      'openai-api/chat/completions',
      {
        body: completionBody(input, languages),
      }
    );
    const quota = {
      code: 'quota',
      error: 'Your free requests have been used up.',
    } as const;
    if (error) {
      if (
        error.context instanceof Response &&
        (await quotaResponse(error.context))
      )
        return quota;
      throw error;
    }
    if (isQuotaExceeded(data)) return quota;
    const response = typeof data === 'string' ? JSON.parse(data) : data;
    if (isQuotaExceeded(response)) return quota;
    const text = response?.choices?.[0]?.message?.content;
    if (response?.error || typeof text !== 'string' || !text.trim())
      throw new Error('Empty result');
    if (input.tool === 'translate') return { translation: text.trim() };
    const definition = parseDefinition(text);
    // A shared text key may already belong to another language. Keep the
    // lookup usable even if the result cannot be stored for this language.
    const stored = await storeWord(
      client,
      input.text,
      languages,
      definition
    ).catch(() => null);
    return {
      word: {
        id: stored?.id ?? null,
        word: input.text,
        language: languages.learn,
        ...definition,
        target_language: languages.native,
      },
    };
  } catch {
    return { error: 'Could not get a result. Please try again.' };
  }
}

const bookmark = z.union([
  z.object({ sentence: z.string().trim().min(1).max(4000) }),
  z.object({ wordId: z.number().int().positive() }),
  z.object({ removeId: z.number().int().positive() }),
]);

export async function bookmarkAction(request: z.infer<typeof bookmark>) {
  try {
    const input = bookmark.parse(request);
    if ('removeId' in input) {
      const client = await createAitalkServerClient();
      const user = await requireUser(client);
      const { error } = await client
        .from('collect')
        .update({ status: 0 })
        .eq('user_id', user.id)
        .eq('id', input.removeId)
        .select('id')
        .single();
      if (error) throw error;
    } else {
      const { client, userId, languages } = await studyContext();
      if ('sentence' in input) {
        const word = await storeWord(client, input.sentence, languages);
        await saveItem(client, userId, languages.learn, word.id, '1');
      } else {
        const { error } = await client
          .from('word')
          .select('id')
          .eq('id', input.wordId)
          .eq('language', languages.learn)
          .single();
        if (error) throw error;
        await saveItem(client, userId, languages.learn, input.wordId, '0');
      }
    }
    revalidatePath('/[locale]/me', 'page');
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
