# 0003 — Open Food Facts lookup

Type: AFK

## What to build

When a scanned barcode isn't in the catalog, fetch it from Open Food Facts and prefill the review form with name and carbs/protein/fat per 100g. The user reviews or corrects before the **Food** is saved. Not found or offline opens the same form empty with a short message. Drinks given per 100ml are treated as per 100g.

## Acceptance criteria

- [ ] Hit → form prefilled with name and Macros per 100g, editable
- [ ] Missing macro from Open Food Facts → field left empty for the user to fill (not silently 0)
- [ ] Not found, network error or timeout → empty form with barcode and a message
- [ ] Requests use a generic app User-Agent (no personal details)
- [ ] Response parsing unit tested against sample payloads (hit, partial, not found)

## Blocked by

- 0002
