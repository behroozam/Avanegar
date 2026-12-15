# Tasks

## 1. Project scaffold

- [x] 1.1 Scaffold Vite + React + TypeScript at the repo root (`package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `src/main.tsx`, `src/App.tsx`) and verify `npm run build` succeeds
- [x] 1.2 Add `@huggingface/transformers` (4.x) and `vitest`, then verify `npm ls @huggingface/transformers` resolves and `npm test` runs an empty suite
- [x] 1.3 Configure Vite for ES-module workers, locally served ORT-Web WASM assets, and COOP/COEP headers on dev and preview servers; verify `crossOriginIsolated === true` in the browser console
- [x] 1.4 Create the folder layout from the proposal (`public/audio-processor.js`, `src/{components,workers,audio,lib}`) and verify files exist and `npm run build` still passes

## 2. Phase 1 gate: model validation in the browser

- [x] 2.1 Define typed worker message protocol in `src/workers/protocol.ts` and verify it type-checks with `tsc --noEmit`
- [x] 2.2 Implement `src/workers/whisper.worker.ts` load path: probe WebGPU and `shader-f16`, choose device/dtype per design D2, load with `WhisperForConditionalGeneration`, `AutoProcessor`, `AutoTokenizer`, and post `progress`/`ready` messages; verify via the validation page that `ready` reports `webgpu`/`q4f16` on the RTX 2060
- [x] 2.3 Implement worker `transcribe` with `language: "fa"`, `task: "transcribe"`, and optional word timestamps; verify a short Persian clip returns Persian text and that `task` is not translate
- [x] 2.4 Build the `/bench` validation page: pick a local WAV, decode and resample to 16 kHz mono, send to worker, display text, backend, load time and latency; verify with a user-supplied Persian WAV (request this file from the user before starting this task)
- [x] 2.5 Implement and unit-test a pure word-level WER function in `src/lib/wer.ts`; verify `npm test` covers insertion, deletion, substitution, and empty reference
- [x] 2.6 Record Phase 1 results (accepted dtype, load time, 4 s vs 30 s window latency, word-timestamp usability, VRAM behaviour) in `design.md`; if q4f16 fails, evaluate q4 / WASM q8 / alternative Persian Whisper ONNX models before continuing, and verify the chosen configuration is stated in design.md
- [ ] 2.7 Verify the WASM fallback by forcing `device: "wasm"` with `q8` and transcribing the same WAV; verify output is Persian and the fallback reason is reported

## 3. Persian text normalization

- [x] 3.1 Implement `src/lib/persian-normalizer.ts` (Arabic Yeh/Alef Maksura/Kaf mapping, whitespace and punctuation spacing, ZWNJ rules, idempotent) and verify with unit tests for every scenario in `specs/persian-text-normalization/spec.md`
- [x] 3.2 Add regression tests for colloquial preservation (`می‌خوام برم خونه`), Latin/digit passthrough, empty input, and idempotence; verify `npm test` passes

## 4. Audio capture and VAD

- [ ] 4.1 Implement `public/audio-processor.js` AudioWorklet that downmixes to mono and posts Float32 frames; verify frames arrive on the main thread in a manual mic test
- [ ] 4.2 Implement `src/audio/microphone.ts` (permission request on start, 16 kHz `AudioContext` with fallback resampler, track release on stop, device-disconnect handling, typed errors for denied / no device); verify unit tests for the resampler (duration preserved, 48 kHz stereo → 16 kHz mono) and a manual permission-denied check
- [x] 4.3 Implement `src/audio/buffer.ts` ring buffer with absolute sample indexes and window extraction; verify unit tests for wraparound, window extraction by absolute range, and bounded memory over a simulated 30 min stream
- [x] 4.4 Implement `src/audio/vad.ts` behind a `Vad` interface (adaptive noise floor, hysteresis, onset pre-roll, end-of-speech hangover); verify unit tests on synthetic silence, noise, tone/speech bursts, and short pauses that do not end an utterance

## 5. Live transcription engine

- [ ] 5.1 Implement a window scheduler (4 s window, 1 s overlap, configurable, adaptive step from measured latency, one inference in flight, coalescing, final-window flush on pause or stop); verify unit tests with a fake clock and fake worker for continuous speech, short utterance, slow inference, and stop-during-inference
- [ ] 5.2 Implement the transcript merger (`committed` vs `partial`, absolute-time dedup, text-overlap fallback, longest-suffix/prefix match, truncated-word replacement); verify unit tests for boundary duplicates, genuine repetition (`خیلی خیلی`), partial replacement, commit on stability, and commit at utterance end
- [ ] 5.3 Add hallucination guards (skip no-speech windows, collapse repetition loops, cap `max_new_tokens`); verify unit tests with looped and empty model outputs
- [ ] 5.4 Wire microphone → VAD → buffer → scheduler → worker → merger → normalizer in a controller (`src/audio/` or `src/lib/`) with an event interface; verify an integration test that replays the supplied WAV as a simulated mic stream and yields committed text without duplicated or dropped words versus the reference (WER recorded)
- [ ] 5.5 Tune window/step/hangover values against recorded Persian speech and record results in design.md; verify partial text first appears within the target latency documented there

## 6. User interface

- [ ] 6.1 Implement `ModelStatus.tsx` (state, aggregated download progress and size, backend, WebGPU availability, local-processing notice, retry); verify component tests for each state and the unavailable-WebGPU message
- [ ] 6.2 Implement `Recorder.tsx` (start/stop, recording indicator, duration timer, disabled-until-ready with reason); verify component tests for toggle, timer, and disabled states
- [ ] 6.3 Implement `Transcript.tsx` (RTL, right alignment, Persian font stack, editable area plus styled non-editable partial tail, copy with confirmation and failure message, clear that discards partial); verify component tests that user edits and caret survive an incoming committed segment
- [ ] 6.4 Implement Persian-language error display for mic permission, unsupported browser, model load failure, and inference failure with retry; verify each error path through component tests or manual triggers
- [ ] 6.5 Compose `App.tsx` with a reducer-based store and responsive layout; verify end-to-end manually in Chrome and Edge: speak Persian, see incremental text, edit, copy, clear

## 7. Optimisation, caching, offline

- [ ] 7.1 Enable Transformers.js browser cache, request `navigator.storage.persist()`, show a quota warning, and warn when persistence fails; verify the second page load issues no model-file network requests (DevTools Network)
- [ ] 7.2 Add a minimal service worker precaching the built app shell; verify the app loads and transcribes with the network set to Offline after the first run
- [ ] 7.3 Handle GPU allocation failure and device loss with a single WASM retry and UI notice; verify by simulating a load failure and confirming fallback and message
- [ ] 7.4 Extend `/bench` with load time, per-window latency, real-time factor and WER vs a pasted reference, and record RTX 2060 Mobile numbers in design.md; verify the page shows all metrics for the supplied WAV
- [ ] 7.5 Confirm model reuse without reload across start/stop cycles and measure memory; verify via logging that `load` runs once per page session

## 8. Documentation and release checks

- [ ] 8.1 Write README (run/build, hardware and browser requirements, first-download size, offline notes, privacy statement, CC-BY-4.0 attribution to `givia` and `mehrshadjavid`, benchmark instructions); verify the documented commands run as written from a clean clone
- [ ] 8.2 Verify no network requests carry audio or transcripts during recording with the model cached (DevTools Network capture), and that no analytics or third-party origins besides the model host are referenced (`grep` of built output)
- [ ] 8.3 Run the full acceptance checklist from the project brief (WebGPU used, incremental Persian text, no server, edit/copy, cached reuse, boundary duplicates/missing words) and verify each item passes; run `npm test` and `npm run build` with no errors
