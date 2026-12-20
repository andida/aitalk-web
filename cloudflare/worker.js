import next from '../.open-next/worker.js';
import { turnChannelPath } from '../src/features/aitalk/lib/turn-channel';
import { upgradeVoiceTurn } from './voice-channel';

export * from '../.open-next/worker.js';

const worker = {
  fetch(request, env, ctx) {
    if (new URL(request.url).pathname === turnChannelPath) {
      return upgradeVoiceTurn(request, env);
    }
    return next.fetch(request, env, ctx);
  },
};

export default worker;
