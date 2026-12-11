# 0019 — Android hands-on check

Type: HITL
Label: ready-for-agent

## What to build

Nothing new. The product owner uses every feature on a real Android phone; problems found are fixed in this branch.

## Acceptance criteria

- [ ] Barcode scan and photo Estimate (camera and gallery) work; permission prompts read right
- [ ] Sign in, sign out and cloud sync work; sign-in survives an app restart
- [ ] Back up shares a file; Restore picks one and loads it
- [ ] Keyboard never hides Save; hardware Back closes sheets and pages instead of quitting
- [ ] Every theme in light and dark; status bar readable; larger font sizes; TalkBack reads the ring and bars

## Found

- Fixed: Android keyboard covered Save changes on the Enter manually form

## Blocked by

- 0017, 0018
