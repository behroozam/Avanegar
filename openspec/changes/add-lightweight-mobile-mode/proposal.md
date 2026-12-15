# Proposal

## Why

The current model (`whisper-large-v3-turbo-persian`, about 567 MB download, plus a 27 MB ONNX Runtime WASM file) is too heavy for phones: long first downloads on mobile data, high memory use that can crash mobile browser tabs, and slow CPU inference when WebGPU is missing. Most people who want Persian voice typing and subtitles are on phones, and the site is already serverless, so a smaller model in the same browser app is the cheapest way to reach them without building native Android/iOS apps.

## What Changes

- Add a **lightweight model profile** based on [`armantee/whisper-base-persian-onnx`](https://huggingface.co/armantee/whisper-base-persian-onnx) (Whisper Base, 74M parameters, Apache-2.0, int8 `q8` files of about 105 MB in total), which is a Persian fine-tune with an ONNX export that already works with Transformers.js and ships alignment heads for word timestamps.
- Add **device-adaptive profile selection**: phones and tablets, devices with low memory, and browsers without WebGPU default to the lightweight profile; capable desktops keep the existing large profile. The user can always switch profiles manually, and the choice is remembered.
- Make the worker, model status panel and protocol **profile-aware** (model id, precision, download size, backend) instead of hard-coding the large model.
- Make the **existing UI usable on phones**: touch-sized controls, single-column layout, safe handling of microphone behaviour on iOS and Android (sample-rate differences, screen lock, tab backgrounding), and clear warnings before big downloads on mobile data.
- Make **file transcription and subtitle generation safe on phones**: limit memory use when decoding long audio and video, and show a clear message instead of crashing when a file is too large.
- Keep the **Samples tab**, voice typing, audio file transcription and SRT/VTT subtitles working in the lightweight profile; update the FAQ and README to explain the two profiles and the quality/size trade-off.
- Out of scope: native Android/iOS apps, an installable PWA / offline app shell, training or converting a new model, and any server-side processing.

## Capabilities

### New Capabilities
- `model-profiles`: defines the large and lightweight model profiles, how the app picks one from device signals (touch/mobile, memory, WebGPU), manual override and persistence, per-profile download size and cache handling, and the quality/size disclosure shown to the user.
- `mobile-friendly-experience`: defines the phone-ready behaviour of the existing features (responsive layout and touch targets, mobile microphone capture, bounded-memory file and video processing, mobile-data warning, and graceful failure on low-memory devices).

### Modified Capabilities
<!-- None. The existing speech-recognition, live-transcription, microphone and UI capabilities are still defined in the unarchived change `add-persian-voice-stt` (there are no specs under openspec/specs/ yet), so this change adds new capabilities and leaves those untouched. -->

## Impact

- Code: [src/workers/protocol.ts](src/workers/protocol.ts) (profiles replace the single `MODEL_ID`), [src/workers/whisper.worker.ts](src/workers/whisper.worker.ts) (profile-driven pipeline, backend choice, cache fallback), [src/hooks/useWhisper.ts](src/hooks/useWhisper.ts), [src/components/ModelStatus.tsx](src/components/ModelStatus.tsx), [src/audio/decode.ts](src/audio/decode.ts), [src/audio/microphone.ts](src/audio/microphone.ts), [src/components/VideoSubtitles.tsx](src/components/VideoSubtitles.tsx), [src/styles.css](src/styles.css), and the FAQ and README text.
- Dependencies: none added; the same Transformers.js and ONNX Runtime Web are used.
- Network and storage: the lightweight profile downloads about 105 MB instead of about 567 MB; a second profile can be cached side by side.
- Risks: Persian accuracy of the base model is lower than the large model; the model only publishes `q8` and fp32 files, so WebGPU on phones may not be usable and the WASM path is the expected route; Safari support for OPFS writes needs verification, with a Cache API fallback planned.
