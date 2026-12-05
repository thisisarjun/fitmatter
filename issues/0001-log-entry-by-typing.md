# 0001 — Log an Entry by typing it in (tracer)

Type: AFK

## What to build

The thinnest end-to-end path: an Expo app that opens in Expo Go on an iPhone, shows today's **Entries** with total carbs/protein/fat in grams, and has an "Add" action. Add opens a form for barcode, name, **Macros** per 100g and grams eaten. Saving creates the **Food** (if its barcode is new) and an **Entry** for today, stored on-device. See CONTEXT.md and docs/adr/0001.

## Acceptance criteria

- [ ] App runs in Expo Go on a real iPhone
- [ ] Saving the form creates a Food and a today Entry; today's list and macro totals update
- [ ] Entry macros = grams / 100 × the Food's Macros per 100g (unit tested)
- [ ] Data survives killing and reopening the app
- [ ] A barcode already in the catalog reuses the existing Food (Food is fixed once saved)

## Blocked by

None - can start immediately
