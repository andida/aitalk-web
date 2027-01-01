# Hands-free turn detection

Only hands-free practice starts the local worker. Azure transcription and
the recording upload fallback still use their existing network paths. No
additional microphone stream, cloud inference endpoint or API key is needed.
The worker only receives copies of 16 kHz mono samples. It keeps the latest
eight seconds in memory, clears the turn between recordings and terminates
when hands-free mode ends.

The first request loads roughly 22 MiB before HTTP compression. This can take
longer than the first answer. A turn that starts before model readiness uses
the energy detector until that turn ends. Unsupported locales, data saver,
worker failure and excessive processing delay also use the energy detector.
Both the Next and Cloudflare asset configurations cache /turn/v1/ as immutable.
When changing a shipped worker, model or runtime, increment the directory version
and update both cache rules and the worker URL together.

## Local assets

- Silero VAD and Smart Turn v3.2 CPU use the same ONNX files as the iPhone
  app. Upstream references and digests are in aitalk-ios/Vendor/ORT/README.md.
- Runtime files are ort.wasm.min.mjs, ort-wasm-simd-threaded.mjs and
  ort-wasm-simd-threaded.wasm from the dist folder of onnxruntime-web 1.23.2.
  Use the WASM entry point with one thread, so cross-origin isolation and
  WebGPU are not required. Preserve TurnModelNotices.txt on redistribution.

## Verification

Run pnpm test:aitalk and pnpm exec tsc --noEmit. With a cleared browser cache,
enter hands-free practice and check that /turn/v1/ assets load from the app
origin. Test an uninterrupted answer, an unfinished clause followed by a pause,
speech resumed during a pause, silence and stopping during capture. Block
the worker request to verify fallback. After leaving, the worker should be
gone and the microphone inactive. Manual recording should not load any models.
