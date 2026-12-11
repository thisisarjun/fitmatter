# 0019 — Android hands-on check

Type: HITL
Label: ready-for-agent

## What to build

Nothing new. The product owner uses every feature on a real Android phone; problems found are fixed in this branch.

## Acceptance criteria

- [ ] Barcode scan and photo Estimate (camera and gallery) work; permission prompts read right
- [x] Sign in, sign out and cloud sync work; sign-in survives an app restart (sign-in, sync and restart checked; sign-out not tried)
- [ ] Profile: sign out syncs first; signing back in merges phone and account logs
- [x] Keyboard never hides Save; hardware Back closes sheets and pages instead of quitting (Back from any page goes to Today, like Cancel)
- [ ] Every theme in light and dark; status bar readable; larger font sizes; TalkBack reads the ring and bars

## Found

- Photo Estimate from the gallery works (emulator)
- Fixed: Android keyboard covered Save changes on the Enter manually form

## Blocked by

- 0017, 0018
