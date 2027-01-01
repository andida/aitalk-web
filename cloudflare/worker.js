import next from '../.open-next/worker.js';
import { gatedAPI, readMode } from '../src/features/aitalk/lib/learner-access';
import {
  standbyPath,
  turnChannelPath,
} from '../src/features/aitalk/lib/turn-channel';
import { serveExamAudio } from './exam-audio';
import { handleHttpTurn, upgradeVoiceTurn } from './voice-channel';
import { handleStandby } from './voice-standby';

export { VoiceStandby } from './voice-standby';
export * from '../.open-next/worker.js';

const worker = {
  fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    // Voice upgrades bypass Next middleware. Do not open an upstream socket first.
    if (
      gatedAPI(pathname) &&
      readMode(request.headers.get('cookie') || '') !== 'adult'
    ) {
      return Response.json(
        { error: 'practice_mode_required' },
        { status: 403, headers: { 'Cache-Control': 'private, no-store' } }
      );
    }
    if (pathname.startsWith('/audio/exams/')) {
      return serveExamAudio(request, env.ASSETS);
    }
    if (pathname === '/api/aitalk/tutor-turn' && request.method === 'POST') {
      return handleHttpTurn(request, env);
    }
    if (pathname === standbyPath) {
      return handleStandby(request, env.VOICE_STANDBY);
    }
    if (pathname === turnChannelPath) {
      return upgradeVoiceTurn(request, env);
    }
    return next.fetch(request, env, ctx);
  },
};

export default worker;
