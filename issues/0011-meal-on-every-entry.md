# 0011 — Meal on every Entry

Type: AFK
Label: ready-for-agent
Parent: 0009

## What to build

Both logging screens ask for the **Meal**: breakfast, lunch, snacks or dinner. Today's **Entries** are grouped under Meal headings with **Calories**.

## Acceptance criteria

- [ ] No Meal is preselected; saving without one shows "Pick a Meal"
- [ ] A picked Meal is kept when a typed barcode turns out to be a saved Food
- [ ] Headings read like "Lunch · 620 kcal", in the order breakfast, lunch, snacks, dinner
- [ ] Newest Entry first within a Meal; empty Meals hidden
- [ ] "No entries yet today" still shows on an empty day

## Blocked by

- 0010
