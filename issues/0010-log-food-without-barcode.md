# 0010 — Log a Food without a barcode

Type: AFK
Label: ready-for-agent
Parent: 0009

## What to build

The typed form no longer needs a barcode, so a **Food** like a banana can be logged. Foods get their own identity; the barcode is optional but still unique. Old test data on the phone is wiped once.

## Acceptance criteria

- [ ] Saving the form with an empty barcode creates a Food and an Entry
- [ ] Two Foods without a barcode can both exist
- [ ] A Food without a barcode appears in Recent and can be logged from there
- [ ] A typed or scanned barcode already saved still uses the saved Food
- [ ] Old tables are recreated once; data survives every later launch
- [ ] Data module tests run real queries

## Blocked by

None - can start immediately
