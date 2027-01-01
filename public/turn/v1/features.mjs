// Smart Turn 3.2 CPU expects Whisper log-mel features, not a transcription.
// 8 s left-padded to 128000 samples, normalized before the centered STFT.
const length = 128000,
  bins = 201,
  frames = 800,
  bands = 80;
const hann = new Float64Array(400),
  cos = new Float64Array(400),
  sin = new Float64Array(400);
for (let i = 0; i < 400; i++) {
  const angle = (-2 * Math.PI * i) / 400;
  cos[i] = Math.cos(angle);
  sin[i] = Math.sin(angle);
  hann[i] = 0.5 - 0.5 * cos[i];
}
const edge = (i) => {
  const mel = (i * (15 + (Math.log(8) * 27) / Math.log(6.4))) / (bands + 1);
  return mel < 15
    ? (mel * 1000) / 15
    : 1000 * Math.exp(((mel - 15) * Math.log(6.4)) / 27);
};
const filters = Array.from({ length: bands }, (_, i) => {
  const l = edge(i),
    c = edge(i + 1),
    r = edge(i + 2);
  const weights = [];
  for (let k = Math.ceil(l / 40); k * 40 < r; k++) {
    weights.push(
      (2 * Math.min((40 * k - l) / (c - l), (r - 40 * k) / (r - c))) / (r - l)
    );
  }
  return { start: Math.ceil(l / 40), weights };
});

// Mixed-radix FFT for 400 = 5*5*2*2*2*2. Scratch space is local to this worker.
const re = new Float64Array(400),
  im = new Float64Array(400);
const tmpR = new Float64Array(400),
  tmpI = new Float64Array(400);
function fft(input, start, stride, offset, size) {
  if (size === 1) {
    re[offset] = input[start] * hann[start % 400];
    im[offset] = 0;
    return;
  }
  const radix = size % 2 === 0 ? 2 : 5;
  const width = size / radix;
  for (let j = 0; j < radix; j++)
    fft(input, start + j * stride, stride * radix, offset + j * width, width);
  for (let k = 0; k < size; k++) {
    const base = offset + (k % width);
    let r = re[base],
      t = im[base];
    for (let j = 1; j < radix; j++) {
      const phase = ((k * j) % size) * stride;
      const at = base + j * width;
      r += re[at] * cos[phase] - im[at] * sin[phase];
      t += re[at] * sin[phase] + im[at] * cos[phase];
    }
    tmpR[k] = r;
    tmpI[k] = t;
  }
  for (let k = 0; k < size; k++) {
    re[offset + k] = tmpR[k];
    im[offset + k] = tmpI[k];
  }
}

export function features(samples) {
  const x = new Float32Array(length + 400);
  const recent = samples.subarray(-length);
  x.set(recent, 200 + length - recent.length);
  let mean = 0,
    variance = 0;
  for (let i = 200; i < length + 200; i++) mean += x[i];
  mean /= length;
  for (let i = 200; i < length + 200; i++) {
    x[i] -= mean;
    variance += x[i] * x[i];
  }
  const gain = 1 / Math.sqrt(variance / length + 1e-7);
  for (let i = 200; i < length + 200; i++) x[i] *= gain;
  for (let i = 1; i <= 200; i++) {
    x[200 - i] = x[200 + i];
    x[length + 199 + i] = x[length + 199 - i];
  }
  const power = new Float64Array(bins);
  const out = new Float32Array(bands * frames);
  let peak = -10;
  const frame = new Float32Array(400);
  for (let f = 0; f < frames; f++) {
    frame.set(x.subarray(f * 160, f * 160 + 400));
    fft(frame, 0, 1, 0, 400);
    for (let k = 0; k < bins; k++) power[k] = re[k] * re[k] + im[k] * im[k];
    for (let b = 0; b < bands; b++) {
      const { start, weights } = filters[b];
      let sum = 0;
      for (let k = 0; k < weights.length; k++)
        sum += weights[k] * power[start + k];
      const value = Math.log10(Math.max(sum, 1e-10));
      out[b * frames + f] = value;
      peak = Math.max(peak, value);
    }
  }
  for (let i = 0; i < out.length; i++)
    out[i] = (Math.max(out[i], peak - 8) + 4) / 4;
  return out;
}
