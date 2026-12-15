# Persian Voice

Browser-based Persian (Farsi) speech-to-text. Recognition runs 100% locally in the browser (WebGPU, with a WASM/CPU fallback). There is no backend, and audio is never uploaded.

Two model profiles are available (chosen automatically, switchable in the UI):

| Profile | Model | Download | Best for |
| --- | --- | --- | --- |
| Large | [`mehrshadjavid/whisper-large-v3-turbo-persian-ONNX`](https://huggingface.co/mehrshadjavid/whisper-large-v3-turbo-persian-ONNX), an ONNX build of [`givia/whisper-large-v3-turbo-persian`](https://huggingface.co/givia/whisper-large-v3-turbo-persian) (CC-BY-4.0) | about 567 MB | Desktops with WebGPU; best accuracy |
| Lite | [`armantee/whisper-base-persian-onnx`](https://huggingface.co/armantee/whisper-base-persian-onnx) (Whisper Base, Apache-2.0, int8) | about 110 MB | Phones, tablets, low-memory devices, browsers without WebGPU |

## Phones and the lite profile

- **Automatic choice.** The lite profile is selected on touch-primary devices (phones and tablets), on devices reporting 4 GB of memory or less, and on browsers without WebGPU. Everything else starts on the large profile. A choice you make in the UI is stored in `localStorage` and always wins.
- **Quality trade-off.** On the bundled sample the lite profile has about 17% word error rate versus about 6% for the large profile, and runs on the CPU (WASM `q8`), about 11x faster than real time on a desktop CPU.
- **Subtitle timing.** The lite model was exported without cross-attentions, so it returns no word timestamps. Subtitle times are estimated inside each 25-second chunk (silence trimmed, words spread by length), so cues can be off by a few seconds. The large profile keeps exact word timestamps.
- **File limits** (to avoid running out of memory while decoding): on phones 30 minutes or 200 MB (large profile on a phone: 15 minutes or 150 MB); on desktops 90 minutes or 1 GB.
- **Recording.** Keep the screen on and the page open. If the page goes to the background the recording stops cleanly and your text is kept. A screen wake lock is requested where supported.
- **Mobile data.** On cellular, data-saver or slow connections the app asks before downloading the model.
- **Caching.** Models are cached per profile in the browser (OPFS where it can write large files, otherwise the Cache API). Persistent storage is requested so the browser is less likely to evict them. If caching is impossible the model still loads, and the app says it will be downloaded again next time.

## What is this?

**آوانگار (Avanegar)** is a free Persian speech-to-text tool that runs entirely in your browser. It has three features:

- **Voice typing:** speak into the microphone and see Persian text appear as you talk.
- **Video subtitles:** pick a video or audio file and get `.srt` / `.vtt` subtitles with timings.
- **Samples:** a ready-made example (voice and video) so you can see the quality before loading the model.

There is no server. The speech model is downloaded once from Hugging Face, cached in your browser, and then everything runs on your own device.

## How it works

1. **Model loading.** A Web Worker ([whisper.worker.ts](src/workers/whisper.worker.ts)) loads the Persian Whisper model with [Transformers.js](https://github.com/huggingface/transformers.js) on top of ONNX Runtime Web. It loads the selected profile and picks the fastest backend for it: the large profile uses WebGPU `q4f16`, WebGPU `q4`, or WASM/CPU `q8`; the lite profile uses WASM/CPU `q8`. The model files are cached in the browser's private storage (OPFS) so later visits don't download them again. Running in a worker keeps the page responsive.
2. **Audio capture and decoding.** The microphone ([microphone.ts](src/audio/microphone.ts)) or an uploaded file ([decode.ts](src/audio/decode.ts)) is converted to 16 kHz mono audio, which is what Whisper expects.
3. **Voice typing (pseudo-streaming).** Whisper is not a streaming model, so [live.ts](src/audio/live.ts) emulates streaming. A simple energy-based voice activity detector ([vad.ts](src/audio/vad.ts)) finds speech; short overlapping windows (about 4 s, 1 s overlap) are transcribed one at a time; and [merger.ts](src/lib/merger.ts) stitches the overlapping results into one text, separating stable text from the still-changing tail.
4. **Video subtitles.** [split.ts](src/audio/split.ts) cuts the audio into chunks at silences. Each chunk is transcribed with word-level timestamps, and [srt.ts](src/lib/srt.ts) groups the words into subtitle cues and writes SRT/VTT.
5. **Persian text cleanup.** [persian-normalizer.ts](src/lib/persian-normalizer.ts) fixes Arabic-vs-Persian letter forms (ي/ك → ی/ک), spacing around punctuation, and the half-space (ZWNJ) in words like «می‌روم» and «کتاب‌ها».
6. **Accuracy score.** [wer.ts](src/lib/wer.ts) computes word error rate against a reference text (used by the Samples tab and `/bench`).

```
mic / file → 16 kHz mono → VAD / chunking → Whisper (worker, WebGPU or WASM)
           → merge + normalize → live text / SRT / VTT
```

## FAQ

**Is my audio uploaded anywhere?**
No. Recognition happens on your device. The only network requests are for the app files and, on first use, the model files from Hugging Face.

**Does it need an internet connection?**
Only for the first visit, to download the app and the model (about 567 MB for `q4f16`). After that the model is cached and the app can transcribe without sending anything out.

**Why is the first load slow?**
The model is large. It is downloaded once and then served from the browser cache. If you clear site data, it will download again.

**Does it work on phones?**
Yes, with the lite profile (about 110 MB, selected automatically on phones and tablets). It is less accurate than the large profile and subtitle timing is approximate. See [Phones and the lite profile](#phones-and-the-lite-profile) for limits and tips.

**Which browser should I use?**
Desktop Chrome or Edge, ideally with WebGPU enabled (check `chrome://gpu`). Other browsers may work through the slower WASM path, but are not tested.

**It is slow or slower than real time. Why?**
Without WebGPU the app uses the CPU (WASM), which is much slower. Integrated GPUs can also be slower than real time on long videos. A dedicated GPU gives the best speed.

**The page says the GPU ran out of memory.**
The app automatically falls back to the WASM backend. Closing other GPU-heavy tabs and reloading can let WebGPU work again.

**Is the text perfect?**
No. It is a machine transcription and can make mistakes with noise, accents, music, overlapping speakers, or rare names. Check important text before using it. Speak clearly and use a good microphone for the best results.

**Which languages does it support?**
Persian (Farsi) only. The model is fixed to Persian and is not meant for other languages.

**Which video formats work?**
Whatever your browser can decode. Chrome and Edge handle MP4, WebM and MKV with common codecs. If a file fails, convert it to MP4 (H.264/AAC) first.

**Why does live typing appear in pieces and sometimes change?**
Whisper processes short windows of audio, not a continuous stream. The latest words can be revised when more audio arrives; text that is older than the overlap stays fixed.

**Can I use it commercially?**
The app code is in this repository. The model is licensed CC-BY-4.0 (attribution required); see the model links above.

**How do I use my own sample?**
Replace the files in `public/samples/` (see [Samples](#samples)).

## Requirements

- Node.js 20+ and npm
- Desktop Chrome or Edge with WebGPU (check `chrome://gpu`). Without WebGPU the app falls back to the slower WASM/CPU path.
- About 600 MB of free browser storage and a network connection for the first model download (about 567 MB for `q4f16`).

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173/. The dev server sends the `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers needed for `SharedArrayBuffer` (multithreaded WASM).

`npm run dev` and `npm run build` first copy the ONNX Runtime WASM files from `node_modules` into `public/ort/` (gitignored), so no CDN is used for them.

### Validate the model with a local audio file

Open http://localhost:5173/#/bench, then:

1. Pick a backend (`auto` selects WebGPU `q4f16`, WebGPU `q4`, or WASM `q8`) and click **Load model**. The first load downloads the model.
2. Choose a Persian WAV or other audio file. It is decoded to 16 kHz mono in the browser.
3. Optionally paste a reference transcript to get a word error rate, then click **Transcribe**.

The page reports backend, load time, inference latency, real-time factor and WER.

## Samples

The **نمونه‌ها** tab (the default) shows a sample voice recording and video with subtitles that this model produced, a side-by-side comparison with the original text, and a word-accuracy score computed in the browser. Buttons let visitors run the same sample through the model on their own device. The files live in `public/samples/`:

| File | Purpose |
| --- | --- |
| `sample.mp4`, `sample.wav` | The sample video and voice |
| `reference.txt` | The text that was actually spoken |
| `sample.srt` | Subtitles generated by the model for the sample (shown instantly, no model needed) |

To use another sample, replace these files. To regenerate `sample.srt`, open the video tab with the model loaded, build subtitles for your file and download the SRT.

## Video subtitles (SRT)

Open the **زیرنویس ویدیو** tab, choose a video (or audio) file and click **ساخت زیرنویس**. The audio is decoded in the browser, transcribed in chunks cut at silences with the same model, and word-level timestamps are grouped into subtitle cues. You can preview the subtitles on the video, click a cue to seek, and download `.srt` or `.vtt`. Supported formats are those your browser can decode (Chrome and Edge handle MP4, WebM and MKV with common codecs). On integrated GPUs this runs slower than real time.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build, with the same headers |
| `npm test` | Run unit tests (Vitest) |
| `npm run typecheck` | Run `tsc --noEmit` |

## Privacy

Audio is processed on your device only. The only network requests are for the app files and the model files from Hugging Face on first use.

## Project plan

The specs, design and task list are in [openspec/changes/add-persian-voice-stt/](openspec/changes/add-persian-voice-stt).
