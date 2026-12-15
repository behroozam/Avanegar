# Proposal

## Why

There is no good way to dictate Iranian Persian in a browser without sending audio to a cloud service. Persian fine-tuned Whisper models now ship browser-ready ONNX builds, and WebGPU makes large-model inference practical on consumer GPUs (target: RTX 2060 Mobile, 6 GB). A fully local "voice typing" app gives Persian users Google-Voice-Typing-style dictation with no backend, no uploads, and offline use after the first model download.

## What Changes

This is a greenfield project (the repository currently contains only OpenSpec scaffolding). The change introduces a client-only React + TypeScript + Vite app, "Persian Voice", that:

- Loads `mehrshadjavid/whisper-large-v3-turbo-persian-ONNX` in a Web Worker via Transformers.js (verified: 128 mel bins, files `onnx/{encoder_model,decoder_model_merged}_{q4f16,q4,quantized}.onnx`, word-timestamp-capable). Uses WebGPU with `q4f16` when `shader-f16` is available, `q4` on WebGPU without f16, and WASM with the `q8` (`*_quantized.onnx`) files when WebGPU is unavailable.
- Captures microphone audio (Web Audio API + AudioWorklet), converts to 16 kHz mono Float32 PCM, and applies a local VAD so silence is not sent to the model.
- Pseudo-streams transcription with ~4 s overlapping windows (~1 s overlap), keeping *committed* and *partial* transcript segments separate and de-duplicating words across window boundaries.
- Post-processes output with a Persian normalizer (Arabic Yeh/Kaf → Persian, ZWNJ handling, whitespace) that does not formalise colloquial speech.
- Provides a simple RTL voice-typing UI: record toggle, status, model/WebGPU indicators, duration, editable transcript, copy, clear, local-processing notice, and error handling.
- Caches model assets (Cache API) for offline reuse and exposes a benchmark harness (load time, per-window latency, WER against a supplied WAV + reference).
- Phase 1 is a validation gate: prove the model loads and transcribes a local WAV in-browser on WebGPU before building mic capture and live transcription. If it cannot run reliably, evaluate alternative Persian Whisper models.

Out of scope: any backend/cloud/paid API, mobile browsers, Firefox/Safari support guarantees, speaker diarisation, translation, model training/conversion, and auto-formalisation of colloquial Persian.

## Capabilities

### New Capabilities
- `local-speech-recognition`: In-worker model loading, WebGPU/WASM backend and dtype selection, forced Persian transcription, asset caching/offline operation, GPU memory failure handling, and privacy guarantees (no network audio egress).
- `microphone-audio-capture`: Microphone permission and capture, AudioWorklet-based 16 kHz mono PCM output, voice activity detection, and audio buffering into utterance windows.
- `live-transcription`: Overlapping-window pseudo-streaming, partial vs committed transcript state, boundary de-duplication, pause/sentence handling, and non-blocking inference scheduling.
- `persian-text-normalization`: Character unification, ZWNJ and whitespace normalisation that preserves valid words, punctuation, and colloquial forms.
- `voice-typing-ui`: RTL Persian interface with recording controls, status/readiness/WebGPU/local indicators, duration, editable transcript, copy/clear, and user-facing error states.

### Modified Capabilities
<!-- None: no existing specs. -->

## Impact

- New project files at repo root: `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `public/audio-processor.js`, `src/{App.tsx,main.tsx,components/,workers/whisper.worker.ts,audio/,lib/}`, test setup, and a benchmark/validation page.
- Dependencies: `react`, `react-dom`, `@huggingface/transformers` (v4.x, brings ONNX Runtime Web), `vite`, `typescript`, `vitest`; VAD is implemented locally (energy-based, optionally upgradeable).
- Runtime constraints: ~563 MB first-run download for `q4f16` (370 MB encoder + 193 MB decoder), requiring Cache API/storage quota and a clear progress UI; Chrome/Edge desktop with WebGPU is the primary target; COOP/COEP headers are needed for multi-threaded WASM fallback.
- No server-side components, external APIs, or telemetry.
