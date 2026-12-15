# Tasks

## 1. Model profiles and selection

- [x] 1.1 Verify the candidate model: check `armantee/whisper-base-persian-onnx` licence and file list, pin a revision, and record sizes; verify by transcribing `public/samples/sample.wav` with it in `/bench` and noting the word error rate against the large model
- [x] 1.2 Replace the single `MODEL_ID` in `src/workers/protocol.ts` with a `PROFILES` table (`large`, `lite`) and add the profile id to the `load` request and `ready` response; verify with `npm run typecheck`
- [x] 1.3 Add a pure `chooseDefaultProfile(signals)` function and a signals reader (mobile UA, coarse pointer, iOS, `deviceMemory`, WebGPU) in a new module; verify with unit tests covering phone, tablet, desktop+WebGPU, desktop without WebGPU, low memory and stored override
- [x] 1.4 Persist the user's profile choice in `localStorage` and make it win over the default; verify with unit tests for read, write and corrupted values
- [x] 1.5 Make `src/workers/whisper.worker.ts` load the selected profile (model id, dtype and backend per profile, WASM `q8` for `lite`, existing WebGPU path for `large`) and keep the WASM fallback and error classification; verify the lite profile loads and transcribes in the browser
- [x] 1.6 Update `src/hooks/useWhisper.ts` for the selected profile, switching profiles (release the model, then load) and per-profile state; verify switching profiles twice in a session works without a page reload
- [x] 1.7 Add a profile picker with size and accuracy trade-off text to `src/components/ModelStatus.tsx`, show the active profile and backend once ready, and add a confirmation when switching with a loaded model; verify visually in the browser on desktop and narrow viewports

## 2. Caching

- [x] 2.1 Extend `src/workers/opfs-cache.ts` to use the Cache API when `createWritable` is unavailable, keeping per-profile keys; verify with a unit test using a stubbed environment and by reloading with the lite profile and seeing no model downloads in the network panel
- [x] 2.2 Handle "no cache possible" by loading for the session and showing a "will download again next time" notice; verify by simulating the failure in a test
- [x] 2.3 Request persistent storage on load and document the behaviour in the README; verify the call is made once per load

## 3. Mobile audio and file handling

- [x] 3.1 Add `visibilitychange`/`pagehide` handling to recording in `src/App.tsx` and `src/audio/microphone.ts`: stop cleanly, flush the last chunk, keep the text, show a notice, and request a screen wake lock where supported; verify with a test of the lifecycle helper and by hiding the tab during a recording
- [x] 3.2 Show a "keep the screen on and the page open" hint while recording and a denied-permission message that still allows file transcription; verify visually
- [x] 3.3 Add file size and duration limits by device class and profile in a new guard module, and call it before decoding in `src/audio/decode.ts` callers (voice upload and video subtitles); verify with unit tests for under, at and over the limit
- [x] 3.4 Reduce peak memory in `src/audio/decode.ts` and the chunk loop (release buffers after each chunk) and add a dedicated, retryable out-of-memory error that keeps produced text; verify with a long-file test run and a simulated allocation failure
- [x] 3.5 Add estimated cue timing for models without word timestamps (`wordTimestamps` flag in the profile table, silence-trimmed even spreading within each chunk, a note on the Subtitles tab); verify with unit tests (cues stay inside the chunk, order preserved) and by playing `sample.mp4` with the generated lite subtitles

## 4. Mobile UI

- [x] 4.1 Rework `src/styles.css` for single-column layout below about 600 px, 44 px minimum control heights, hidden columns and lighter friezes; verify at 360 px width in the browser with no horizontal scroll on every tab
- [x] 4.2 Add the metered-connection confirmation using `navigator.connection` before downloads, with the size on the load button when the API is missing; verify with a stubbed connection in a unit test and by emulating a cellular connection in the browser
- [x] 4.3 Show the CPU-slowness notice and chunk progress ("N of M") for subtitles and file transcription; verify visually with the lite profile on WASM
- [x] 4.4 Add a phone and lightweight-profile entry to `src/components/Faq.tsx` and update `README.md` (profiles, sizes, automatic choice, limits); verify the FAQ renders and the README text matches the implemented limits

## 5. Device verification and release

- [ ] 5.1 Test on a real Android Chrome device and a real iPhone Safari device: load the lite profile, record voice typing, transcribe an audio file and generate subtitles; record results (speed, memory problems, threading) in this change's notes and fix blockers
- [ ] 5.2 Run `npm test` and `npm run build`, then deploy through the GitHub Pages workflow and verify the lite profile loads from `https://avanegar.behroozam.com` on a phone
