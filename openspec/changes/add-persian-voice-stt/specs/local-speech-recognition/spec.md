# Spec Delta

## Purpose

Defines how the app loads a Persian Whisper model and transcribes audio entirely on the user's device, using the GPU when possible, with cached assets and no audio leaving the browser.

## ADDED Requirements

### Requirement: Persian transcription of 16 kHz audio
The system SHALL transcribe 16 kHz mono Float32 PCM audio into Persian text using Whisper transcription mode with the language forced to Persian (`fa`), never translation and never automatic language detection.

#### Scenario: Persian WAV file transcribed
- **WHEN** a Persian speech WAV recording is supplied to the validation page
- **THEN** the system outputs Persian text for that recording in the browser, with no network request carrying audio data

#### Scenario: Non-Persian speech
- **WHEN** audio in another language is transcribed
- **THEN** the system still decodes with language `fa` and task `transcribe`

### Requirement: Model loaded off the main thread once per session
The system SHALL load and run the model in a Web Worker and SHALL NOT reload it between transcription requests within a session.

#### Scenario: Responsive UI during load
- **WHEN** the model is loading or an inference is running
- **THEN** the main thread continues to handle UI events without blocking

#### Scenario: Repeated transcription
- **WHEN** multiple transcription requests are made after the model is ready
- **THEN** the model is loaded only once

### Requirement: WebGPU backend selection with precision fallback
The system SHALL use WebGPU when available, using `q4f16` weights if the adapter supports `shader-f16` and `q4` weights otherwise, and SHALL report the chosen backend and precision.

#### Scenario: WebGPU with f16
- **WHEN** a WebGPU adapter with `shader-f16` is available
- **THEN** the system loads the `q4f16` encoder and decoder on the `webgpu` device

#### Scenario: WebGPU without f16
- **WHEN** a WebGPU adapter without `shader-f16` is available
- **THEN** the system loads the `q4` encoder and decoder on the `webgpu` device

### Requirement: WASM CPU fallback
The system SHALL fall back to WASM/CPU inference with 8-bit quantized weights when WebGPU is unavailable or fails to initialise, and SHALL tell the user which backend is active.

#### Scenario: No WebGPU
- **WHEN** the browser does not expose WebGPU
- **THEN** the system loads the model on the WASM backend and reports that CPU inference is in use

#### Scenario: WebGPU initialisation fails
- **WHEN** WebGPU model creation throws an error or device-allocation failure
- **THEN** the system retries once on the WASM backend and reports the fallback reason

### Requirement: Model asset caching and offline use
The system SHALL download model assets on first use, persist them in browser storage, and load them from storage on later sessions without network access.

#### Scenario: First load
- **WHEN** the model is loaded for the first time
- **THEN** the system shows download progress and stores the assets in browser cache

#### Scenario: Offline reload
- **WHEN** assets are cached and the browser is offline
- **THEN** the model loads and transcribes successfully

#### Scenario: Storage unavailable
- **WHEN** the browser refuses to persist the assets (quota or policy)
- **THEN** the system still operates for the current session and warns that the model will be re-downloaded next time

### Requirement: Privacy of audio
The system SHALL process audio only on the user's device and SHALL NOT send audio, transcripts, or usage telemetry to any server. The only permitted network requests are for application files and model assets.

#### Scenario: Network inspection during transcription
- **WHEN** a user transcribes speech with the model already cached
- **THEN** no network requests are issued during recording or transcription

### Requirement: Inference failure handling
The system SHALL surface model-load and inference failures, including GPU out-of-memory, as recoverable errors without crashing the page.

#### Scenario: GPU out of memory at load
- **WHEN** GPU memory allocation fails while loading the model
- **THEN** the system reports the failure and attempts the WASM fallback

#### Scenario: Inference error mid-session
- **WHEN** a single inference call throws
- **THEN** the error is reported, the offending window is dropped, and later windows continue to be processed

### Requirement: Measurable benchmarks
The system SHALL provide a benchmark mode that reports model load time, per-inference latency, real-time factor, and word error rate against a supplied reference transcript for a given audio file.

#### Scenario: Benchmark run
- **WHEN** a user supplies a WAV file and reference text to the benchmark mode
- **THEN** the system displays the backend, precision, load time, inference latency, and WER
