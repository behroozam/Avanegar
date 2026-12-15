# Design

## Context

See [proposal.md](proposal.md) for motivation. Current state relevant to the approach:

- [protocol.ts](../../../src/workers/protocol.ts) hard-codes one `MODEL_ID` and the `q4f16 | q4 | q8` dtypes; [whisper.worker.ts](../../../src/workers/whisper.worker.ts) detects WebGPU, loads the pipeline with the same dtype for encoder and decoder, and falls back to WASM `q8`.
- Model files are cached with a custom OPFS cache ([opfs-cache.ts](../../../src/workers/opfs-cache.ts)) that uses `createWritable()`. That API is not available in Safari, so the cache silently cannot store files there.
- [decode.ts](../../../src/audio/decode.ts) reads the whole file into an `ArrayBuffer`, decodes it with `decodeAudioData`, then renders a full 16 kHz buffer. Memory use grows with file length, which is risky on phones.
- [microphone.ts](../../../src/audio/microphone.ts) already tries a 16 kHz `AudioContext` and otherwise resamples; [live.ts](../../../src/audio/live.ts) uses a 120 s ring buffer and one inference at a time.
- The layout in [styles.css](../../../src/styles.css) has only a few breakpoints (520/700/1100 px) and desktop-sized controls.
- Candidate model: `armantee/whisper-base-persian-onnx` (Apache-2.0, converted from `C1Tech/whisper_base_persian`). It publishes fp32 and int8 (`_quantized`) encoder and merged-decoder files only: about 26 MB + 79 MB for `q8`, plus tokenizer files (about 6 MB). It has 8 alignment heads in `generation_config.json`, so word timestamps are possible. There are no `q4`/`fp16` files.

## Goals / Non-Goals

**Goals:**
- One build, two profiles, chosen automatically with a manual override.
- The lightweight profile downloads about 110 MB and runs on a typical mid-range phone browser.
- Existing features keep working unchanged on desktop with the large profile.

**Non-Goals:**
- Native apps, PWA/offline shell, push or background processing.
- Training, fine-tuning or converting a new model. If the candidate proves unusable, the design is unchanged and only the profile's model id and files change.
- Changing the large profile's behaviour.

## Decisions

### D1. Profile table replaces the single model constant
Define a `PROFILES` table in the shared protocol module: `{ id: "large" | "lite", modelId, dtypes per backend, approxBytes, label }`. The worker receives the profile id in the `load` request and everything else (model id, dtype, progress, ready message, FAQ/UI text) reads from the table.

- Alternative: two builds or two URLs. Rejected: duplicates deployment and hides the manual override.
- Alternative: choose dtype only and keep one model. Rejected: the large model's smallest quantisation is still hundreds of MB.

### D2. Device signals for the automatic default, with a user override stored in `localStorage`
Default to `lite` when any of these holds: `navigator.userAgentData?.mobile`, a coarse primary pointer (`matchMedia("(pointer: coarse)")`) with a narrow viewport, an iOS/iPadOS signal (UA plus `maxTouchPoints > 1`), `navigator.deviceMemory <= 4`, or no WebGPU adapter. Otherwise `large`. A stored user choice always wins. The decision logic is a pure function of a "signals" object so it can be unit-tested.

- Alternative: only look at WebGPU. Rejected: many phones now expose WebGPU yet still lack the memory for the large model.
- Note: `deviceMemory` exists only in Chromium and is capped at 8, so it is a hint, not a gate.

### D3. Backend choice for `lite`: WASM `q8` first, WebGPU opt-in later
The lite model only has fp32 and `q8` files, and int8 quantised ops are poorly supported on WebGPU. The worker loads `lite` on the WASM backend with `q8`. WebGPU with fp32 is not used because it is about 4x the download. The load path keeps the existing "retry on WASM" structure, so a future fp16/q4 build of the lite model can be added to the profile table without code changes.

- Alternative: ship a self-converted `q4f16` lite model. Rejected for this change (out of scope, new maintenance burden); recorded as a follow-up.
- Threading: with the cross-origin isolation service worker already in place, WASM can use several threads; on iOS where isolation may fail, single thread is accepted.

### D4. Cache fallback for browsers without `createWritable`
Extend the custom cache: if `createWritable` is missing, store responses in the Cache API (the lite files are at most about 80 MB each, within Cache API limits) and read from it in `match`. For the large profile on those browsers, keep today's behaviour (the large profile is not auto-selected there). If no cache works, the model still loads for the session and the UI says so.

- Alternative: `createSyncAccessHandle` in the worker (works in Safari). Rejected for now: more code and needs a worker-only path; the Cache API is simpler for files of this size.

### D5. Bounded-memory file processing
Add a file-size and duration guard before decoding (limits per profile and device class, e.g. lite on mobile: about 30 minutes of audio and a 200 MB file) and keep decoding to one pass with immediate release of intermediate buffers. Split the audio into silence-aligned chunks as today, but free each chunk after its inference. Surface out-of-memory exceptions as a dedicated, retryable error that keeps text produced so far.

- Alternative: stream-decode with WebCodecs or ffmpeg.wasm. Rejected: adds a dependency and size, against the goal of a lightweight mobile mode. The limit plus a clear message is the honest first step.

### D6. Mobile microphone lifecycle
Listen for `visibilitychange` and `pagehide` while recording: stop the microphone cleanly, flush the final chunk, keep the text, and show a "recording paused" notice. Show a "keep the screen on and the page open" hint, and request a screen wake lock where supported. Resampling stays as implemented; it is verified on real devices.

### D7. Responsive UI via CSS plus a small connection check
Single-column layout and 44 px minimum control heights below about 600 px, hide columns and reduce friezes. Read `navigator.connection` (`saveData`, `effectiveType`, `type === "cellular"`) where available to show a confirmation before the download; if the API is missing, show the size on the button only.

### D8. Estimated cue timing when the model has no timestamps
Verified in task 1.1: the lite model was exported without cross-attentions, so Transformers.js cannot return word timestamps (it throws), and it emits no segment timestamps. The profile table gets a `wordTimestamps` flag. For profiles without it, the worker returns plain text per chunk, and a new pure helper in `src/lib/srt.ts` creates words from the text, trims leading and trailing silence of the chunk by energy, and spreads the words evenly by character count across the speech span, then reuses `buildCues`. Cues never leave the chunk's time range, so the error is bounded by the chunk length (about 25 s) and is usually a couple of seconds.

- Alternative: lite subtitles only on the large profile. Rejected by the user: breaks parity on phones.
- Alternative: re-export the model with attentions. Rejected for this change (out of scope, see Non-Goals); possible follow-up.

## Risks / Trade-offs

- [Lower accuracy of Whisper Base] → Show the trade-off before download, keep the large profile one tap away, and compare both on the bundled sample using the existing word-accuracy score before release.
- [Candidate model repo is small and unofficial] → Pin to a specific model revision in the profile table and verify files and licence in a task; the profile table makes swapping the model a one-line change.
- [WASM-only on phones can be slower than real time] → Show a slowness notice, progress counts, and the file-length limit.
- [iOS Safari memory limits kill tabs] → Size limits, buffer release between chunks and a dedicated out-of-memory message; test on a real iPhone.
- [Safari storage quota may evict cached models] → Request persistent storage where available and tolerate re-download.
- [Service worker cross-origin isolation behaves differently on iOS] → Verify threading on real devices; fall back to one thread.
- [Estimated cue timing is approximate] → Bounded by chunk range, silence trimming, and a visible note on the Subtitles tab; verify sync on the sample.
- [Measured quality: word error rate 16.7% vs 6.3% for the large model on the bundled sample, about 11x real-time on a desktop CPU] → Disclosed before download.

## Migration Plan

1. Land the profile table and selection with the large profile unchanged and tested on desktop.
2. Add the lite profile and verify its quality on the bundled sample.
3. Add the cache fallback, memory guards and mobile UI; test on at least one Android Chrome and one iOS Safari device.
4. Update FAQ and README and deploy through the existing GitHub Pages workflow.

Rollback: remove the lite profile from the table so the automatic default returns to the large profile; no data migration is needed because caches are per model id.

## Open Questions

- Exact file-length and file-size limits per device class (set from device testing).
- Whether to later publish our own `q4f16` conversion of the base model to enable WebGPU on phones.
