import { httpTutorTurn, type VoiceBindings } from '@/features/aitalk/http-turn';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';

async function voiceBindings() {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const { env } = await getCloudflareContext({ async: true });
    return env as VoiceBindings;
  } catch {
    return undefined;
  }
}

export function POST(request: Request) {
  return httpTutorTurn(request, createAitalkServerClient, voiceBindings);
}
