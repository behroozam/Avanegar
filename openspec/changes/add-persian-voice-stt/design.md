# Design

## Context

Greenfield repo; only OpenSpec scaffolding exists. See proposal.md for motivation and scope.

Facts verified against `mehrshadjavid/whisper-large-v3-turbo-persian-ONNX` (not assumed):
- Library tag `transformers.js`; Whisper large-v3-turbo fine-tune (32 encoder layers, 4 decoder layers, d_model 1280, 128 mel bins, 30 s chunk, 16 kHz).
- ONNX files under `onnx/`: `encoder_model_{q4f16,q4,quantized}.onnx` (370 MB / 425 MB / 645 MB) and `decoder_model_merged_{q4f16,q4,quantized}.onnx` (193 MB / 334 MB / 438 MB). There is no fp16/fp32 file. `quantized` is what Transformers.js calls dtype `q8`.
- Exported with `output_attentions=True`, so word-level timestamps (`return_timestamps: "word"`) are possible via cross-attention alignment heads in `generation_config.json`.
- README documents loading with `WhisperForConditionalGeneration.from_pretrained(id, { device: "webgpu", dtype: { encoder_model: "q4f16", decoder_model_merged: "q4f16" } })`. q4f16 requires `shader-f16`; q4 is for WebGPU without f16; q8 is for WASM.
- Tokenizer files come from `openai/whisper-large-v3-turbo`. License CC-BY-4.0 (attribution needed in the UI/README).
- Latest `@huggingface/transformers` is 4.3.2; this version is the baseline.

Whisper always encodes a padded 30 s input, so encoder cost per call is constant regardless of window length; a 4 s window is not 7x cheaper than a 30 s one. This drives the windowing design.

## Goals / Non-Goals

**Goals:**
- A proven end-to-end path (file → worker → WebGPU → Persian text) before any live audio work.
- Live feel on an RTX 2060 Mobile with q4f16, with bounded latency and no unbounded queues.
- Pure, unit-testable logic modules (normalizer, VAD, buffer, transcript merger) separate from browser APIs.

**Non-Goals:**
- Server fallback, accounts, persistence of transcripts, multi-language support, or fine-tuning/conversion.
- Neural VAD in the first iteration (can be swapped in behind the same interface).

## Decisions

### D1. Use `WhisperForConditionalGeneration` + `AutoProcessor`/`AutoTokenizer` in the worker, falling back to `pipeline` only if the Phase 1 spike shows no difference
The README shows the model-class path with per-component dtypes, which the generic `pipeline("automatic-speech-recognition", id, { dtype })` examples do not guarantee. Direct classes expose `generate` options (`language: "fa"`, `task: "transcribe"`, `return_timestamps`, `return_token_timestamps`, `max_new_tokens`) and let us reuse the loaded model across calls. Alternative: `pipeline` (simpler, but less control over timestamps and generation, and weaker verification against this repo). Phase 1 decides finally and records the outcome.

### D2. Backend/dtype selection in the worker
Probe `navigator.gpu.requestAdapter()` and `adapter.features.has("shader-f16")`:
- WebGPU + f16 → `device: "webgpu"`, `q4f16` for both components.
- WebGPU without f16 → `device: "webgpu"`, `q4`.
- Otherwise, or on WebGPU creation/OOM failure → `device: "wasm"`, `q8`.
One automatic retry on WASM; the reason is posted to the UI. Rationale: only these combinations exist in the repo. Alternative: user-selectable precision; deferred, but the config is a parameter so a debug override is cheap. Expected GPU footprint of q4f16 is roughly 0.6 GB of weights plus KV cache and activations, which fits 6 GB; measured in Phase 1/5 rather than asserted.

### D3. Worker message protocol
Typed discriminated unions. Main → worker: `load`, `transcribe {id, audio: Float32Array (transferred), prompt?, options}`, `dispose`. Worker → main: `progress` (per file, aggregated on main), `ready {device, dtype, loadMs}`, `result {id, text, words?, inferMs}`, `error {id?, kind, message}`. Audio buffers are transferred, not copied. The worker serialises inference (one in flight); the scheduler lives on the main thread so it can coalesce.

### D4. Audio capture: AudioWorklet + resampling
`public/audio-processor.js` registers a worklet that forwards mono frames (channel average) to the main thread in ~128–4096 sample batches. An `AudioContext` created with `sampleRate: 16000` lets the browser resample (supported in Chrome/Edge); if the context reports a different rate, a linear/windowed-sinc resampler in `audio/` converts to 16 kHz. Rejected: `ScriptProcessorNode` (deprecated, main-thread); running VAD inside the worklet (harder to test; VAD is pure TS on the main thread, cheap at 16 kHz).

### D5. VAD: energy + adaptive noise floor with hysteresis
Frame-based (e.g. 30 ms) RMS/log-energy against an adaptive noise floor, with onset confirmation, an end-of-speech hangover (~600–800 ms), and a pre-roll (~300 ms). Implemented behind a `Vad` interface so Silero (ONNX via onnxruntime-web) can replace it later. Chosen for zero extra download and testability; trade-off is weaker robustness in noisy rooms.

### D6. Windowing and the 30 s encoder cost
Utterance-driven windows: while speech is active, every ~step (window 4 s − overlap 1 s = 3 s of new audio) submit the last ≤4 s (including the 1 s overlap). Transformers.js pads to 30 s; per-call latency is therefore dominated by the fixed encoder cost, and window size mostly affects decoder time and context. Latency is measured in Phase 1; if encoder time on the 2060 exceeds the 3 s step, the scheduler widens the step automatically (adaptive step = max(3 s, 1.2 × measured latency)). Rolling-buffer design: a ring buffer of 16 kHz samples with absolute sample indexes so window start/end are stable and timestamps map to absolute time.

### D7. Partial/committed merging using word timestamps with text-overlap fallback
Each result is aligned to absolute time. Words whose end time lies before `windowEnd − overlap` (i.e. not near the trailing edge) are *stable*; stable words not already committed are appended to the committed list; words after that boundary form the *partial* tail, replaced on each result. Duplicate suppression: drop incoming words whose absolute start is < `committedEndTime − tolerance`, plus a longest-common-suffix/prefix word-sequence match (on normalised tokens) as a safety net when timestamps drift or are unavailable. Genuine repeats are kept because suppression is keyed on time overlap, with the text match only applied inside the overlap region. At utterance end (VAD hangover) a final window flushes and commits everything. Alternative considered: agreement-based commit (LocalAgreement-n, as in whisper-streaming) — more robust to timestamp error, costs an extra window of latency; retained as a fallback if timestamps prove unreliable in Phase 3 tests.

### D8. Hallucination guards
Skip windows with no VAD speech; discard outputs when speech fraction is tiny; collapse n-gram repetition loops beyond a limit; `max_new_tokens` capped relative to window length; no conditioning on prior text initially (avoids loop propagation), prompting evaluated later.

### D9. Persian normaliser as a pure function
Ordered, regex-based and idempotent: char map (ي/ى→ی, ك→ک; optionally strip tatweel and diacritics only when clearly stray), whitespace/punctuation spacing, ZWNJ rules limited to unambiguous cases (می/نمی prefix, ها/های suffix). Applied to each *committed* segment and to the partial tail for display, never to already user-edited text. No dictionary-based formalisation. Heavier libraries (e.g. hazm) are rejected as server/Python or large.

### D10. UI state and editable transcript
React with a small reducer/store; no state library. The editor is a `<textarea dir="rtl">` (or contenteditable) holding the *user-owned* text; the transcript model appends committed segments to the end of user text and renders the partial tail as a separate, non-editable, styled element directly after the editable area so edits never collide with in-flight text. Caret and selection are never programmatically reset. Rejected: rewriting the whole textarea value on each result (violates the "don't overwrite" requirement and breaks caret).

### D11. Caching and offline
Rely on Transformers.js's browser Cache API (`env.useBrowserCache = true`, model files cached by URL) and call `navigator.storage.persist()` / `estimate()` to request durable storage and warn on low quota. App shell is cached by a minimal service worker for offline start (precache of built assets); the model host (`huggingface.co`) remains the only remote origin and is not used once cached. Allow `env.allowRemoteModels` and optionally self-hosting model files under `public/models/` as a documented option for strict-offline deployments. Alternative: IndexedDB custom store — unnecessary given built-in caching.

### D12. Build/serve config
Vite + React + TS. Worker as ES module (`new Worker(new URL(...), { type: "module" })`). ORT-Web WASM files served locally (not CDN) to honour "no external dependencies" beyond model assets; dev/preview servers send COOP/COEP headers to enable `SharedArrayBuffer` multithreaded WASM, with graceful single-thread behaviour if absent.

### D13. Validation and benchmark page
A separate `/bench` route (dev tool, not the main UI) loads a user-chosen WAV, decodes to 16 kHz mono via `OfflineAudioContext`, transcribes (30 s chunks with `chunk_length_s` as needed), and reports load time, latency, RTF, and WER vs. a pasted reference using a pure-TS word-level edit distance. This is Phase 1's proof and Phase 5's benchmark harness. Testing: Vitest for pure modules (normaliser, VAD on synthetic signals, buffer, merger with scripted window outputs, WER); browser/GPU behaviour verified manually or by Playwright with `--enable-unsafe-webgpu` where practical, since CI GPUs are unreliable.

## Risks / Trade-offs

- [Model doesn't run reliably on WebGPU at q4f16 in Transformers.js] → Phase 1 is a hard gate; try `q4`, WASM `q8`, then evaluate alternative Persian Whisper ONNX builds (e.g. other `whisper-*-persian` exports); record the outcome in this design before continuing.
- [Fixed 30 s encoder cost makes 4 s windows slow] → adaptive step, measured latency display, coalescing; if still too slow consider a smaller Persian Whisper model as an option.
- [~563 MB first download, quota limits] → progress UI, resumable per-file caching, `storage.persist()`, quota warning, clear explanation before download.
- [Word timestamps unreliable for Persian or add latency] → text-overlap merge fallback and LocalAgreement alternative (D7); timestamps are an optimisation, not a dependency of correctness.
- [Whisper hallucinations on silence/noise] → VAD gating plus repetition guards (D8).
- [Energy VAD misfires in noise] → adaptive floor, configurable thresholds, `Vad` interface allows a neural swap.
- [GPU OOM/device loss on 6 GB cards or with other GPU apps] → catch device-lost and allocation errors, auto-retry on WASM, expose `performance`/`estimate` info; `navigator.gpu` has no direct VRAM query, so monitoring is by failure handling plus load-time deltas.
- [Large WASM fallback is slow for a large-v3-turbo model] → shown clearly in UI as degraded; not a target for live use.
- [COOP/COEP headers can break embedding third-party resources] → none are used; documented for deployers.
- [Licensing] → CC-BY-4.0 attribution to `givia` and `mehrshadjavid` in README/About.

## Migration Plan

Greenfield; no migration. Deploy as static files (any static host sending COOP/COEP headers). Rollback is redeploying the previous build; users' model cache is keyed by URL so it survives app updates.

## Phase 1 results (recorded during implementation)

- **Hardware actually available:** HP laptop, Intel Core Ultra 7 265HX, integrated Intel Xe graphics only (no NVIDIA GPU), so the RTX 2060 target in the brief does not apply to this machine. WebGPU reports `shader-f16`, so the app selects `webgpu` + `q4f16`.
- **Loading:** `pipeline("automatic-speech-recognition")` with per-component dtype works (D1 deviation: pipeline rather than model classes; it also returns word timestamps). First load downloads 567 MB (~30 s on this network); cached load takes ~3.5 s. The Cache API silently failed to store the 370 MB encoder, so model files are stored in OPFS instead (see `src/workers/opfs-cache.ts`).
- **Accuracy:** a 188 s Persian recording (formal and colloquial speech, English terms, numbers), transcribed in 25 s hard-cut chunks, scored 8.1 % WER against the reference. Errors: code-switched terms are transliterated (Kubernetes, PostgreSQL), numbers come out as digits rather than spoken forms or garbled ("۲۲۶", "۵۰۰۱"), a few word-level substitutions, and several words dropped at hard chunk edges (fixed for uploads by cutting at silence).
- **Latency on integrated GPU:** 12–110 s per 25 s chunk (real-time factor roughly 0.5–4, highly variable, driven by decoded token count). This is too slow for 3 s-step live windows on this hardware. Live mode therefore lags here, and the UI shows a "falling behind" warning. Options not yet evaluated: a smaller Persian Whisper ONNX model for live use, keeping large-v3-turbo for file transcription; `q4` vs `q4f16`; measuring on a discrete GPU.
- **WebNN/NPU:** the NPU is not reachable through the Transformers.js WebGPU or WASM backends used here, so it is not used.
