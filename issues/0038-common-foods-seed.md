# 0038 — Common foods list inside the app

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

A read-only list of about 300–500 common generic **Foods** (banana, rice, egg and similar), per 100 g with **Macros**, bundled inside the app from a public-domain source (USDA FoodData Central, Foundation and SR Legacy). It shows in the Add screen search beside "Eaten before", works offline and needs no server. Picking one fills a new **Entry** like any other Food. Source and license are noted in the repo.

## Acceptance criteria

- [ ] Typing in Add finds common foods that were never eaten before
- [ ] Picking one fills the Entry form with name and Macros for the chosen grams
- [ ] Works offline; adds no network call and no new dependency
- [ ] Source, license and date of the data recorded in docs
- [ ] Search over the list covered by tests

## Blocked by

None - can start immediately
