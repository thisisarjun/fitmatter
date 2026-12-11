# 0017 — Android debug build runs on a device

Type: HITL
Label: ready-for-agent

## What to build

Fitmatter opens on an Android phone or emulator from a local debug build. The app gets an Android package id matching the iOS bundle id, `android/` is generated from `app.json` and git-ignored like `ios/`, and the build-and-install command is written down. ADR 0001 and CONTEXT.md stop saying "iPhone only".

Human part: install Android Studio (SDK, platform tools, emulator) and connect a phone or start an emulator.

## Acceptance criteria

- [x] `app.json` has an Android package id
- [x] Debug build installs and opens on Android; Today shows
- [x] `android/` is git-ignored; prebuild leaves package.json scripts unchanged
- [x] Build command recorded; ADR 0001 and CONTEXT.md mention Android

## Blocked by

None - can start immediately
