# Spec Delta

## Purpose

Defines the user-facing voice-typing interface: recording controls, system status indicators, an editable RTL Persian transcript, and clear error communication.

## ADDED Requirements

### Requirement: Recording control and status
The system SHALL provide a single start/stop microphone control, a visible recording status indicator, and an elapsed recording duration that updates while recording.

#### Scenario: Toggle recording
- **WHEN** the user activates the microphone control while the model is ready
- **THEN** recording starts, the status indicator shows "recording", and the duration counts up from 00:00

#### Scenario: Model not ready
- **WHEN** the model has not finished loading
- **THEN** the microphone control is disabled and the reason is displayed

### Requirement: Model and backend indicators
The system SHALL show model state (not loaded, downloading with percentage, initialising, ready, error), the active backend (WebGPU or CPU/WASM), and whether WebGPU is available.

#### Scenario: Download progress
- **WHEN** model files are downloading
- **THEN** the interface shows aggregated progress and downloaded size

#### Scenario: WebGPU unavailable
- **WHEN** the browser lacks WebGPU
- **THEN** the interface shows that WebGPU is unavailable and that CPU mode, which is slower, is in use

### Requirement: Local-processing notice
The system SHALL display a persistent indication that transcription runs locally and that audio is not uploaded.

#### Scenario: Notice visible
- **WHEN** the application is open in any state
- **THEN** the local-processing notice is visible

### Requirement: RTL Persian transcript
The system SHALL render the transcript right-to-left with right alignment and Persian-capable typography, and SHALL display committed and partial text visually distinguishable.

#### Scenario: Mixed content
- **WHEN** the transcript contains Persian text with Latin words and digits
- **THEN** the text renders in RTL order with correct bidirectional layout

#### Scenario: Partial text
- **WHEN** partial text is present
- **THEN** it is styled differently from committed text and is replaced in place when updated

### Requirement: Editable transcript preserved during live updates
The system SHALL let the user edit the transcript at any time, including while recording, and SHALL NOT overwrite user edits or reset the cursor when new text arrives.

#### Scenario: Edit during recording
- **WHEN** the user corrects a word in committed text while recording continues
- **THEN** the correction persists and new text is appended at the end without moving the caret

#### Scenario: New text after edit
- **WHEN** a new committed segment arrives after the user has edited earlier text
- **THEN** only the new segment is appended and the edited text is unchanged

### Requirement: Copy and clear
The system SHALL provide a button that copies the full transcript to the clipboard with confirmation, and a button that clears the transcript.

#### Scenario: Copy
- **WHEN** the user activates copy
- **THEN** the transcript text, committed plus partial, is placed on the clipboard and a confirmation is displayed

#### Scenario: Clear
- **WHEN** the user activates clear
- **THEN** committed and partial text are removed and any in-progress partial result is discarded

#### Scenario: Clipboard denied
- **WHEN** clipboard access is refused
- **THEN** the user sees an error and can still select the text manually

### Requirement: Actionable error display
The system SHALL show understandable, dismissible, Persian-language errors for microphone permission problems, unsupported browsers, model load failures, and inference failures, each with a suggested next step.

#### Scenario: Microphone permission denied
- **WHEN** the browser reports the microphone permission was denied
- **THEN** the interface explains how to allow microphone access and lets the user retry

#### Scenario: Model load failure
- **WHEN** model loading fails
- **THEN** the interface shows the failure and a retry action
