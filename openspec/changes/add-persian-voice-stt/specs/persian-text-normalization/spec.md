# Spec Delta

## Purpose

Defines a conservative normalisation of Persian text that unifies character variants and spacing while preserving what the speaker said and valid Persian words.

## ADDED Requirements

### Requirement: Arabic letter unification
The system SHALL map Arabic Yeh (U+064A) and Alef Maksura (U+0649) to Persian Yeh (U+06CC) and Arabic Kaf (U+0643) to Persian Kaf (U+06A9).

#### Scenario: Arabic variants
- **WHEN** the input contains "كتاب" and "علي" typed with Arabic Kaf and Yeh
- **THEN** the output contains "کتاب" and "علی" with Persian Kaf and Yeh

### Requirement: Whitespace normalisation
The system SHALL collapse runs of spaces and tabs into one space, remove spaces before closing punctuation, trim leading and trailing whitespace of the result, and preserve line breaks.

#### Scenario: Extra spaces
- **WHEN** the input is "سلام   دنیا ،  خوبی ؟"
- **THEN** the output is "سلام دنیا، خوبی؟"

### Requirement: ZWNJ handling
The system SHALL collapse repeated ZWNJ (U+200C) into one, remove ZWNJ at word edges and next to spaces, and insert ZWNJ only for the unambiguous prefix "می" and "نمی" before a verb stem and for the plural suffixes "ها" and "های" attached by a space to a noun.

#### Scenario: Verb prefix
- **WHEN** the input is "می رود" or "نمی خواهم"
- **THEN** the output is "می‌رود" and "نمی‌خواهم" with a ZWNJ

#### Scenario: Redundant ZWNJ
- **WHEN** the input contains consecutive or word-edge ZWNJ characters
- **THEN** they are reduced to a single interior ZWNJ or removed

#### Scenario: Already correct text
- **WHEN** the input already has correct half-spaces
- **THEN** the output is identical to the input

### Requirement: Non-destructive and idempotent
The system SHALL NOT change valid Persian words, digits, Latin text, or punctuation meaning, SHALL NOT convert colloquial forms to formal forms, and SHALL be idempotent.

#### Scenario: Colloquial Persian preserved
- **WHEN** the input is "می‌خوام برم خونه"
- **THEN** the output keeps "خوام", "برم" and "خونه" unchanged

#### Scenario: Idempotence
- **WHEN** the output of normalisation is normalised again
- **THEN** the result is identical

#### Scenario: Empty or non-Persian input
- **WHEN** the input is empty or contains only Latin text
- **THEN** the output equals the input after whitespace normalisation
