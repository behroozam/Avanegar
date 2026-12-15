# Spec Delta

## Purpose

Defines how the app obtains microphone audio, delivers it as 16 kHz mono PCM, and detects speech so that silence is not sent for transcription.

## ADDED Requirements

### Requirement: Microphone permission and lifecycle
The system SHALL request microphone access only when the user starts recording, and SHALL release the microphone and stop all audio processing when the user stops recording.

#### Scenario: Start recording
- **WHEN** the user starts recording and grants permission
- **THEN** audio capture begins and the browser microphone indicator is active

#### Scenario: Permission denied
- **WHEN** the user denies microphone permission or no input device exists
- **THEN** recording does not start and the user sees a specific error explaining the cause and how to recover

#### Scenario: Stop recording
- **WHEN** the user stops recording
- **THEN** all microphone tracks are stopped and the browser microphone indicator turns off

### Requirement: 16 kHz mono PCM output
The system SHALL deliver captured audio as mono Float32 PCM at 16,000 Hz regardless of the device's native sample rate or channel count, without blocking the main thread.

#### Scenario: 48 kHz stereo device
- **WHEN** the input device captures at 48 kHz with two channels
- **THEN** downstream consumers receive 16 kHz mono samples with a preserved duration

#### Scenario: Device change mid-session
- **WHEN** the active microphone is disconnected during recording
- **THEN** recording stops and the user is informed

### Requirement: Local voice activity detection
The system SHALL classify incoming audio as speech or non-speech locally, and SHALL NOT submit windows that contain no speech for transcription.

#### Scenario: Silence
- **WHEN** the microphone captures only background noise for the duration of a window
- **THEN** no transcription request is issued for that window

#### Scenario: Speech onset
- **WHEN** speech begins after silence
- **THEN** audio from slightly before the detected onset is retained so the first word is not clipped

#### Scenario: Brief pause inside an utterance
- **WHEN** the speaker pauses for less than the configured end-of-speech hangover
- **THEN** the pause does not end the utterance

### Requirement: Bounded audio buffering
The system SHALL buffer audio in a bounded rolling buffer with explicit window-extraction support, and SHALL NOT grow memory unboundedly during long recordings.

#### Scenario: Long recording
- **WHEN** a user records continuously for 30 minutes
- **THEN** audio memory retained by the buffer remains bounded to the configured maximum
