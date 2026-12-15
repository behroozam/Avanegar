# Spec Delta

## Purpose

Defines pseudo-streaming transcription over a non-streaming Whisper model: overlapping windows, partial versus committed text, boundary de-duplication, and non-blocking scheduling.

## ADDED Requirements

### Requirement: Overlapping window transcription
The system SHALL transcribe speech incrementally using windows of approximately 4 seconds that overlap the previous window by approximately 1 second, with both values configurable.

#### Scenario: Continuous speech
- **WHEN** a user speaks continuously for 12 seconds
- **THEN** transcription requests are issued for successive overlapping windows and text appears before the user stops speaking

#### Scenario: Short utterance
- **WHEN** an utterance ends before a full window has accumulated
- **THEN** the remaining speech audio is transcribed as a final shorter window

### Requirement: Partial and committed transcript separation
The system SHALL maintain committed text, which is never rewritten by later windows, separately from partial text, which MAY be replaced by each new result for the still-open region.

#### Scenario: New window result
- **WHEN** a new window result arrives
- **THEN** only the partial region is replaced and previously committed text is unchanged

#### Scenario: Text becomes stable
- **WHEN** a segment is stable across consecutive windows or lies before the retained overlap region
- **THEN** it is moved from partial to committed

#### Scenario: Utterance ends
- **WHEN** speech ends and the final window is processed
- **THEN** all remaining partial text is committed

### Requirement: Boundary de-duplication
The system SHALL NOT emit words twice because of window overlap, and SHALL NOT drop words that were spoken inside the overlap.

#### Scenario: Word spoken across a window boundary
- **WHEN** a word falls inside the overlap of two windows and both windows transcribe it
- **THEN** it appears once in the transcript

#### Scenario: Genuine repetition
- **WHEN** the speaker deliberately repeats a word, such as "خیلی خیلی"
- **THEN** both occurrences are kept

#### Scenario: Word cut by a boundary
- **WHEN** a word is truncated at a window edge and transcribed differently in the next window
- **THEN** the later, more complete transcription is used

### Requirement: Pause and sentence handling
The system SHALL treat a sustained pause as an utterance boundary that commits pending text, and SHALL keep existing sentence punctuation produced by the model.

#### Scenario: Pause between sentences
- **WHEN** the speaker pauses longer than the end-of-speech threshold
- **THEN** pending partial text is committed and the next speech starts a new utterance appended after it with a separating space

### Requirement: Non-blocking inference scheduling
The system SHALL run at most one inference at a time, keep the UI responsive, and avoid unbounded queue growth when inference is slower than real time.

#### Scenario: Inference slower than real time
- **WHEN** a window takes longer to transcribe than the audio it covers
- **THEN** the system skips or coalesces queued windows to bound latency and informs the user that transcription is lagging, without discarding audio that has not yet been transcribed

#### Scenario: Recording stopped during inference
- **WHEN** the user stops recording while an inference is in flight
- **THEN** the in-flight and remaining final window are completed and committed

### Requirement: Hallucination suppression on non-speech
The system SHALL discard model outputs for windows with no detected speech and well-known silence hallucinations, such as repeated-phrase loops.

#### Scenario: Repetition loop output
- **WHEN** the model returns the same phrase repeated beyond a configured limit for one window
- **THEN** the repetition is collapsed or the result discarded and not appended to the transcript
