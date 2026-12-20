export function shouldCaptureSpeechAsWav(options: {
  userAgent: string;
  mediaRecorderMimeType: string;
}) {
  const ios = /iPad|iPhone|iPod/i.test(options.userAgent);
  return ios || !options.mediaRecorderMimeType.toLowerCase().includes('webm');
}

type CaptureBrowser = {
  isSecureContext: boolean;
  navigator: {
    userAgent: string;
    mediaDevices?: Partial<Pick<MediaDevices, 'getUserMedia'>>;
  };
  MediaRecorder?: Partial<Pick<typeof MediaRecorder, 'isTypeSupported'>>;
  AudioContext?: { prototype: Partial<AudioContext> };
  webkitAudioContext?: { prototype: Partial<AudioContext> };
};

// Detect support without opening the microphone or asking for permission.
export function resolveSpeechCapture(browser: CaptureBrowser) {
  if (browser.isSecureContext === false) return 'insecure';
  if (typeof browser.navigator.mediaDevices?.getUserMedia !== 'function')
    return 'no-microphone';

  const mimeType = webmRecordingType(browser);
  if (
    !shouldCaptureSpeechAsWav({
      userAgent: browser.navigator.userAgent,
      mediaRecorderMimeType: mimeType,
    })
  )
    return { format: 'webm', mimeType } as const;

  // The WAV path reads PCM directly from Web Audio, without MediaRecorder.
  const audio = (browser.AudioContext || browser.webkitAudioContext)?.prototype;
  if (
    typeof audio?.createMediaStreamSource === 'function' &&
    typeof audio.createScriptProcessor === 'function' &&
    typeof audio.createGain === 'function'
  )
    return { format: 'wav', mimeType: 'audio/wav' } as const;
  return 'no-recorder';
}

export function encodeMonoWav(chunks: Float32Array[], sampleRate: number) {
  const sampleCount = chunks.reduce((total, chunk) => total + chunk.length, 0);
  const bytesPerSample = 2;
  const buffer = new ArrayBuffer(44 + sampleCount * bytesPerSample);
  const view = new DataView(buffer);
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + sampleCount * bytesPerSample, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, sampleCount * bytesPerSample, true);

  let offset = 44;
  for (const chunk of chunks) {
    for (let index = 0; index < chunk.length; index += 1) {
      const sample = Math.max(-1, Math.min(1, chunk[index] ?? 0));
      view.setInt16(
        offset,
        sample < 0 ? sample * 0x8000 : sample * 0x7fff,
        true
      );
      offset += bytesPerSample;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function recordingFilename(type: string) {
  if (type.includes('wav')) return 'speech.wav';
  return type.includes('mp4') ? 'speech.mp4' : 'speech.webm';
}

// Downsample the microphone's native rate without requiring Safari to open
// a non-native AudioContext. Filter before decimation to avoid folding high
// frequencies into the speech band. Keep the filter history across callbacks.
export function createSpeechBuffer(sampleRate: number) {
  const rate = Math.min(sampleRate, 16000);
  const chunks: Float32Array[] = [];
  const taps = 32;
  const history = new Float32Array(taps + 1);
  const kernel = new Float32Array(taps);
  const cutoff = (0.41 * rate) / sampleRate;
  let sum = 0;
  for (let i = 0; i < taps; i++) {
    const x = Math.PI * (i - (taps - 1) / 2);
    const window = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (taps - 1));
    kernel[i] = (window * Math.sin(2 * cutoff * x)) / x;
    sum += kernel[i];
  }
  for (let i = 0; i < taps; i++) kernel[i] /= sum;

  let phase = 0;
  let cursor = 0;
  return {
    push(input: Float32Array) {
      if (rate === sampleRate) {
        const copy = input.slice();
        chunks.push(copy);
        return copy;
      }
      const output = new Float32Array(
        Math.floor((phase + input.length * rate) / sampleRate)
      );
      let index = 0;
      for (const value of input) {
        history[cursor] = value;
        cursor = (cursor + 1) % history.length;
        phase += rate;
        if (phase < sampleRate) continue;
        phase -= sampleRate;
        let sample = 0;
        // Interpolate fractional positions for 44.1 kHz microphones.
        const delay = phase / rate;
        for (let i = 0; i < taps; i++) {
          const current = history[(cursor + i + 1) % history.length];
          const previous = history[(cursor + i) % history.length];
          sample += (current + delay * (previous - current)) * kernel[i];
        }
        output[index++] = sample;
      }
      chunks.push(output);
      return output;
    },
    wav(trimQuiet = false) {
      // Auto-send already waited for silence. Only remove confirmed quiet
      // PCM at the edges, with padding for soft consonants and pauses.
      if (!trimQuiet) return encodeMonoWav(chunks, rate);
      const pad = Math.ceil(rate * 0.2);
      let first = 0;
      let last = chunks.length;
      const quiet = (part: Float32Array) =>
        part.every((x) => Math.abs(x) < 0.004);
      while (first < last && quiet(chunks[first])) first++;
      if (first === last) return encodeMonoWav(chunks, rate);
      while (last > first && quiet(chunks[last - 1])) last--;
      let left = pad;
      let right = pad;
      while (first > 0 && left > 0) left -= chunks[--first].length;
      while (last < chunks.length && right > 0) right -= chunks[last++].length;
      return encodeMonoWav(chunks.slice(first, last), rate);
    },
    clear() {
      chunks.length = 0;
    },
  };
}

export function startWavCapture(
  stream: MediaStream,
  audioContext: AudioContext,
  onSamples?: (samples: Float32Array) => void,
  retain = true
) {
  const source = audioContext.createMediaStreamSource(stream);
  const processor = audioContext.createScriptProcessor(1024, 1, 1);
  const mute = audioContext.createGain();
  mute.gain.value = 0;
  const buffer = createSpeechBuffer(audioContext.sampleRate || 48000);
  processor.onaudioprocess = (event) => {
    const samples = buffer.push(event.inputBuffer.getChannelData(0));
    onSamples?.(samples);
    if (!retain) buffer.clear();
  };
  source.connect(processor);
  processor.connect(mute);
  mute.connect(audioContext.destination);

  let stopped = false;
  const finish = () => {
    if (stopped) return;
    stopped = true;
    processor.onaudioprocess = null;
    processor.disconnect();
    source.disconnect();
    mute.disconnect();
    // The caller owns the context across hands-free turns.
  };

  return {
    stop(trimQuiet = false) {
      finish();
      return buffer.wav(trimQuiet);
    },
    cancel() {
      buffer.clear();
      finish();
    },
  };
}

function writeAscii(view: DataView, offset: number, value: string) {
  for (let index = 0; index < value.length; index += 1) {
    view.setUint8(offset + index, value.charCodeAt(index));
  }
}

// Some mobile browsers advertise WebM but reject the bitrate or encoder
// when starting. Keep the original microphone stream for a WAV fallback.
export function startWebmRecorder(stream: MediaStream, mimeType: string) {
  for (const options of [
    { mimeType, audioBitsPerSecond: 32000 },
    { mimeType },
  ]) {
    try {
      const recorder = new MediaRecorder(stream, options);
      recorder.start();
      return recorder;
    } catch {
      // Only synchronous initialization failures are safe to retry.
    }
  }
  return null;
}

export function webmRecordingType(
  browser: Pick<CaptureBrowser, 'MediaRecorder'> = globalThis
) {
  try {
    const recorder = browser.MediaRecorder;
    return (
      ['audio/webm;codecs=opus', 'audio/webm'].find((type) =>
        recorder?.isTypeSupported?.(type)
      ) ?? ''
    );
  } catch {
    return '';
  }
}
