import { features } from './features.mjs';
import { env, InferenceSession, Tensor } from './ort.wasm.min.mjs';

env.wasm.numThreads = 1;
env.wasm.wasmPaths = new URL('./', import.meta.url).href;
const load = async (name) => {
  const response = await fetch(new URL(name, import.meta.url));
  if (!response.ok) throw new Error('Missing model');
  return InferenceSession.create(await response.arrayBuffer(), {
    executionProviders: ['wasm'],
  });
};
const rate = new Tensor('int64', BigInt64Array.of(16000n), []);
let vad, smart, active;
const fail = () => self.postMessage({ type: 'failed' });
Promise.all([load('silero-vad.onnx'), load('smart-turn-v3.2-cpu.onnx')])
  .then((models) => {
    [vad, smart] = models;
    self.postMessage({ type: 'ready' });
  })
  .catch(fail);

class Turn {
  state = new Tensor('float32', new Float32Array(256), [2, 1, 128]);
  block = new Float32Array(576);
  fill = 0;
  history = new Float32Array(128000);
  cursor = 0;
  speaking = false;
  voiced = 0;
  quiet = 0;
  score = null;
  constructor(id) {
    this.id = id;
  }

  async write(samples, stamp) {
    let i = 0;
    while (i < samples.length && active === this) {
      const n = Math.min(512 - this.fill, samples.length - i);
      this.block.set(samples.subarray(i, i + n), 64 + this.fill);
      this.fill += n;
      i += n;
      if (this.fill < 512) break;
      this.fill = 0;
      this.history.set(this.block.subarray(64), this.cursor);
      this.cursor = (this.cursor + 512) % this.history.length;
      const { output, stateN } = await vad.run({
        input: new Tensor('float32', this.block, [1, 576]),
        state: this.state,
        sr: rate,
      });
      this.state = stateN;
      this.block.copyWithin(0, 512);
      const p = output.data[0];
      if (!(p >= 0 && p <= 1)) throw new Error('Invalid VAD output');
      this.speaking = p >= (this.speaking ? 0.32 : 0.55);
      if (this.speaking) {
        this.quiet = 0;
        this.voiced++;
        this.score = null;
      } else if (++this.quiet === 10) {
        if (this.voiced >= 3 && active === this) {
          const pcm = new Float32Array(this.history.length);
          pcm.set(this.history.subarray(this.cursor));
          pcm.set(
            this.history.subarray(0, this.cursor),
            pcm.length - this.cursor
          );
          const result = await smart.run({
            input_features: new Tensor('float32', features(pcm), [1, 80, 800]),
          });
          this.score = result.logits.data[0];
          if (!(this.score >= 0 && this.score <= 1))
            throw new Error('Invalid endpoint output');
        }
        this.voiced = 0;
      }
      if (active === this)
        self.postMessage({
          type: 'state',
          id: this.id,
          stamp,
          speaking: this.speaking,
          quiet: this.quiet * 32,
          voiced: this.voiced,
          score: this.score,
        });
    }
  }
}
// Serialize recurrent inference. Reset immediately on cancel, including during await.
let jobs = Promise.resolve();
self.onmessage = ({ data }) => {
  if (data.type === 'start') active = new Turn(data.id);
  else if (data.type === 'stop') active = undefined;
  else if (data.type === 'pcm' && active?.id === data.id) {
    const turn = active;
    jobs = jobs.then(() => turn.write(data.samples, data.stamp)).catch(fail);
  }
};
