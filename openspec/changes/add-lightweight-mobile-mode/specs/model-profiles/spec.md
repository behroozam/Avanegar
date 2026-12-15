# Spec Delta

## Purpose

Defines the selectable speech model profiles (a large high-accuracy one and a lightweight one for phones and weak devices), how the app chooses between them, and how the choice and its trade-offs are shown to the user.

## ADDED Requirements

### Requirement: Two model profiles
The system SHALL offer a "large" profile (the existing Persian Whisper large-v3-turbo model) and a "lightweight" profile (a Persian Whisper Base model whose total download is about 150 MB or less), and SHALL load exactly one profile per session.

#### Scenario: Lightweight profile loaded
- **WHEN** the lightweight profile is chosen and the user loads the model
- **THEN** only that profile's files are downloaded and transcription uses that profile

#### Scenario: Same behaviour across profiles
- **WHEN** either profile is ready
- **THEN** voice typing, audio file transcription, video subtitles and the Samples tab use the same interface and produce Persian text with language forced to Persian

### Requirement: Automatic default profile
The system SHALL default to the lightweight profile on phones and tablets (touch-primary or mobile user agents), on devices reporting 4 GB of memory or less, and on browsers without WebGPU, and SHALL default to the large profile otherwise.

#### Scenario: Phone visit
- **WHEN** a first-time visitor opens the app on a phone
- **THEN** the lightweight profile is preselected before any model download starts

#### Scenario: Desktop with WebGPU
- **WHEN** a first-time visitor opens the app on a desktop browser with WebGPU and more than 4 GB of memory
- **THEN** the large profile is preselected

#### Scenario: Desktop without WebGPU
- **WHEN** a first-time visitor opens the app on a desktop browser without WebGPU
- **THEN** the lightweight profile is preselected

### Requirement: Manual override that persists
The system SHALL let the user switch profile before loading a model, SHALL remember that choice on the device, and SHALL prefer the remembered choice over the automatic default on later visits.

#### Scenario: User picks the large profile on a phone
- **WHEN** the user selects the large profile and reloads the app later
- **THEN** the large profile is still selected and no automatic default overrides it

#### Scenario: Switching after load
- **WHEN** a model is already loaded and the user selects a different profile
- **THEN** the system releases the loaded model and loads the new profile only after the user confirms

### Requirement: Profile disclosure before download
The system SHALL show, for the selected profile, its download size, an indication that it works fully on the device, and a plain statement that the lightweight profile is faster and smaller but less accurate than the large one, before any download begins.

#### Scenario: Size shown
- **WHEN** the model is not loaded
- **THEN** the interface shows the selected profile's approximate download size and the accuracy trade-off

#### Scenario: Active profile visible
- **WHEN** a model is ready
- **THEN** the interface shows which profile and backend are in use

### Requirement: Backend and precision fit the profile
The system SHALL run the lightweight profile with the precision its published files support and SHALL fall back to CPU (WASM) if the preferred backend fails to initialise or runs out of memory, reporting the fallback to the user.

#### Scenario: GPU backend fails
- **WHEN** the GPU backend fails while loading the lightweight profile
- **THEN** the system retries on the CPU backend and shows that a fallback occurred

#### Scenario: Both backends fail
- **WHEN** neither backend can load the profile
- **THEN** the system shows a clear error with a retry action and does not leave a partially loaded model

### Requirement: Independent caching per profile
The system SHALL cache each profile's files on the device so repeat visits do not download them again, SHALL keep profiles cached independently, and SHALL work when the browser cannot write large files to the preferred storage by using an alternative browser cache.

#### Scenario: Repeat visit
- **WHEN** a profile was downloaded before and the user loads it again
- **THEN** no model files are downloaded again

#### Scenario: Storage method unavailable
- **WHEN** the browser does not support the preferred storage method for writing model files
- **THEN** the system caches the lightweight profile using an alternative storage and still loads it

#### Scenario: Cache not usable
- **WHEN** no caching is possible
- **THEN** the model still loads for the current session and the user is told it will be downloaded again next time
