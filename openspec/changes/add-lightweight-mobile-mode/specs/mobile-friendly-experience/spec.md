# Spec Delta

## Purpose

Defines how the existing features (voice typing, file transcription, video subtitles, samples) behave on phones and tablets: layout and touch use, microphone capture quirks, memory-safe file handling and honest warnings about data and size.

## ADDED Requirements

### Requirement: Phone-sized responsive layout
The system SHALL present all tabs in a single-column layout without horizontal scrolling on viewports 360 px wide and up, with interactive controls at least 44 px tall and decorative ornaments hidden when they would crowd content.

#### Scenario: Small phone viewport
- **WHEN** the app is opened on a 360 px wide viewport
- **THEN** every tab fits without horizontal scrolling and all buttons are at least 44 px tall

#### Scenario: Touch interaction
- **WHEN** the user taps the record, upload or subtitle controls
- **THEN** the controls respond without requiring hover or precise pointing

### Requirement: Mobile data warning
The system SHALL warn the user before downloading a model when the browser reports a metered or slow connection (such as cellular or data saver), showing the download size and offering to continue or cancel, and SHALL NOT start the download until the user confirms.

#### Scenario: Metered connection
- **WHEN** the connection is reported as cellular or data-saver and the user starts loading a model
- **THEN** a confirmation shows the download size and the download starts only after the user accepts

#### Scenario: Unknown connection type
- **WHEN** the browser does not report connection information
- **THEN** the system shows the model size on the load button and does not block the download

### Requirement: Microphone capture on mobile browsers
The system SHALL capture microphone audio on mobile browsers whose audio hardware runs at sample rates other than 16 kHz by converting it to 16 kHz mono, and SHALL tell the user to keep the screen on and the page in the foreground while recording.

#### Scenario: Device at 44.1 or 48 kHz
- **WHEN** the device does not provide 16 kHz audio
- **THEN** recording still works and the transcription receives 16 kHz mono audio

#### Scenario: Page hidden while recording
- **WHEN** the page goes to the background or the screen locks during recording
- **THEN** the system stops the recording cleanly, keeps the text already produced and tells the user that recording was paused

#### Scenario: Microphone permission denied
- **WHEN** the user denies the microphone permission
- **THEN** the system shows how to allow it for the site and stays usable for file transcription

### Requirement: Bounded memory for long files
The system SHALL process audio and video files in bounded memory, SHALL refuse files that exceed a documented per-device limit with a clear message before any heavy work starts, and SHALL NOT crash or freeze the page while processing allowed files.

#### Scenario: File over the limit
- **WHEN** the user picks a file longer or larger than the device limit
- **THEN** the system explains the limit and suggests a shorter file, and does not start decoding

#### Scenario: Long allowed file
- **WHEN** the user processes a file within the limit
- **THEN** progress is shown and the page stays responsive until the transcript or subtitles are complete

#### Scenario: Memory failure
- **WHEN** decoding or inference fails because the device runs out of memory
- **THEN** the system keeps already produced text, shows an out-of-memory message and lets the user retry with a shorter file

### Requirement: Lightweight-profile feature parity
The system SHALL keep voice typing, audio file transcription, video subtitles (SRT and VTT download) and the Samples tab fully functional when the lightweight profile is active. Subtitle cue times SHALL come from word timestamps when the model provides them and SHALL otherwise be estimated within each audio chunk.

#### Scenario: Subtitles with the lightweight profile
- **WHEN** the user generates subtitles for a video with the lightweight profile loaded
- **THEN** the system produces timed cues that can be previewed and downloaded as SRT and VTT

#### Scenario: Model without timestamps
- **WHEN** the active model returns no word timestamps
- **THEN** each chunk's text is split into cues spread across the speech portion of that chunk, and cues stay within the chunk's time range

#### Scenario: Samples with the lightweight profile
- **WHEN** the user runs a sample through the model with the lightweight profile
- **THEN** the result and the word-accuracy comparison are shown as with the large profile

### Requirement: Honest slowness and quality communication
The system SHALL tell the user when processing will likely be slower than real time (CPU backend) and that the lightweight profile may make more mistakes, and SHALL show processing progress for long tasks.

#### Scenario: CPU backend
- **WHEN** the active backend is CPU
- **THEN** the interface states that processing can be slower than the audio length

#### Scenario: Progress during subtitles
- **WHEN** subtitles are being generated
- **THEN** the interface shows how many chunks are done out of the total

### Requirement: FAQ and README explain the profiles
The system SHALL explain in its FAQ and README what the two profiles are, their sizes, the accuracy trade-off and when each is chosen automatically.

#### Scenario: User opens the FAQ
- **WHEN** the user opens the FAQ
- **THEN** it includes an entry on phone use and the lightweight profile with its approximate size and limitations
