# 0018 — Day picker works on Android

Type: AFK
Label: ready-for-agent

## What to build

Tapping the day on Today or Week picks a past day on Android. The inline calendar inside a sheet is iOS-only; on Android the native date dialog opens directly, with no extra sheet behind it. Future days stay unpickable. iOS is unchanged.

## Acceptance criteria

- [x] Android: tapping the day opens the native date dialog; choosing a day switches to it; cancel changes nothing
- [x] Days after today cannot be picked on either platform
- [ ] iOS picker looks and works as before (not run: code read only, check at next iPhone build)
- [x] Tests pass

## Blocked by

- 0017
