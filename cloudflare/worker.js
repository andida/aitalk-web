import next from '../.open-next/worker.js';
import { turnChannelPath } from '../src/features/aitalk/lib/turn-channel';
import { handleHttpTurn, upgradeVoiceTurn } from './voice-channel';

export * from '../.open-next/worker.js';

const worker = {
  fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/aitalk/tutor-turn' && request.method === 'POST') {
      return handleHttpTurn(request, env);
    }
    if (pathname === turnChannelPath) {
      return upgradeVoiceTurn(request, env);
    }
    return next.fetch(request, env, ctx);
  },
};

export default worker;
