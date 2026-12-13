# 0027 — Phase 5 PRD: favorites, weight, reminders, saved meals, common foods

Type: PRD
Label: ready-for-agent

Terms are defined in CONTEXT.md. Stack: docs/adr/0001. Backend: docs/adr/0002. Platform code: docs/adr/0003.

## Problem Statement

I log the same few foods every day and have to hunt through "Eaten before" each time. I set a Daily goal but the app never shows whether my body is moving toward it. I forget to log dinner, and a forgotten day breaks my Streak. When I eat the same breakfast every morning I add its foods one by one.

## Solution

Pin favorite Foods so they sit above "Eaten before" on the Add screen. Log my weight and see a trend line on Week. Turn on one daily reminder, off by default, that stays quiet on days I have already logged. Save a set of Foods as a **Saved meal** and log all of it in one go. A built-in list of common foods, marked with a green check, saves me typing and tells me which foods are the app's own. Weights and Saved meals are backed up to my account like Entries; favorites and the reminder setting stay on the phone.

## User Stories

### Favorites

1. As a user, I want to mark a Food as a favorite, so that I can find it fast.
2. As a user, I want favorites listed above "Eaten before" on the Add screen, so that my usual foods are one tap away.
3. As a user, I want to remove a favorite, so that the list stays mine.
4. As a user, I want typing in the search box to filter favorites too, so that nothing hides from search.
5. As a user, I want a favorite to stay a favorite when I correct the Food's name or Macros, so that fixing a typo does not lose it.
6. As a user, I want a favorite whose Entries I deleted to stay listed, so that I do not lose a pinned food by tidying up.
7. As a user, I want the star to be easy to hit and labeled for screen readers, so that it works with TalkBack and VoiceOver.
8. As a user with no favorites, I want the Add screen to look as it does today, so that it is not cluttered.

### Weight

9. As a user, I want to log my weight for today in kilograms, so that I can follow my progress.
10. As a user, I want to log or change the weight for an earlier day, so that I can catch up.
11. As a user, I want one weight per day, the latest one I typed, so that the trend is not noisy.
12. As a user, I want to delete a weight I typed by mistake, so that the trend is right.
13. As a user, I want invalid weights (zero, negative, absurdly large) rejected with a clear message, so that I do not save nonsense.
14. As a user, I want a Weight card on Week showing my latest weight, so that I see it at a glance.
15. As a user, I want the card to show the change over the last 7 days, so that I see direction without reading a chart.
16. As a user, I want a line over the last 30 days, so that I see the trend.
17. As a user with fewer than 2 weights, I want a plain "Log a weight to see your trend" instead of an empty chart, so that I know what to do.
18. As a user, I want days without a weight to be skipped on the line rather than shown as zero, so that gaps do not look like drops.
19. As a user, I want my weights backed up with my account, so that a new phone keeps them.
20. As a signed-out user, I want weights kept on the phone only, with the same warning as my food log, so that I know the risk.

### Reminders

21. As a user, I want a daily reminder switch on Profile, off by default, so that the app never nags me unasked.
22. As a user, I want to pick the time, so that it fits my evening.
23. As a user, I want the phone's permission asked only when I switch the reminder on, so that I am not asked at first launch.
24. As a user who denied permission, I want the switch to explain how to allow it, so that I am not left confused.
25. As a user, I want no reminder on a day I have already logged something, so that it is never wrong.
26. As a user, I want the reminder to keep coming on later days, so that I do not have to turn it back on.
27. As a user, I want switching it off to cancel every pending reminder, so that it really stops.
28. As a user, I want the reminder text to be short and plain ("Log what you ate today"), so that it is not pushy.
29. As an Android user, I want the reminder to work with the phone's own notification settings, so that I can silence it there.
30. As a user, I want the reminder to survive a phone restart, so that it does not silently stop.

### Saved meals

31. As a user, I want to save the Entries I logged under one Meal today as a Saved meal, so that I can reuse them.
32. As a user, I want to name a Saved meal, so that I recognise it ("Usual breakfast").
33. As a user, I want a Saved meal to remember each Food and its grams, so that logging it is exact.
34. As a user, I want to see my Saved meals on the Add screen, so that I can pick one.
35. As a user, I want to log a Saved meal to a chosen Meal and day, so that one tap adds all its Foods.
36. As a user, I want the Entries it creates to be independent, so that editing or deleting one never changes the Saved meal or the others.
37. As a user, I want a Saved meal to log the numbers it saved, even if I later corrected a Food, so that it stays predictable.
38. As a user, I want to rename a Saved meal, so that I can fix it.
39. As a user, I want to remove one Food from a Saved meal, so that I can adjust it without starting over.
40. As a user, I want to delete a Saved meal without touching any Entry, so that my log is safe.
41. As a user, I want a name already used by another Saved meal rejected, so that two do not look alike.
42. As a user, I want my Saved meals backed up with my account, so that a new phone keeps them.
43. As a user, I want Saved meals merged with the account's on sign-in, none duplicated, so that nothing is lost or doubled.

### Common foods

46. As a user, I want to find common foods like banana or rice when I search, even if I have never eaten them in the app, so that I do not type them in.
47. As a user, I want the common foods to work offline, so that logging never waits for signal.
48. As a user, I want a green check on built-in foods, so that I can tell them from my own.
49. As a user, I want the check to have a text label for screen readers, so that it is not colour alone.
50. As a user, I want built-in foods to be impossible to delete or edit as Foods, so that I cannot break the shared list.
51. As a user, I want an Entry I log from a built-in food to be freely editable and deletable, so that it behaves like every other Entry.
52. As a user, I want my own food with the same name to win over the built-in one, so that my numbers are used.

### Everywhere

44. As a signed-in user, I want sign-out to sync weights and Saved meals first, like Entries, so that nothing is lost.
45. As a tester on an older build, I want the app to keep working while the cloud knows about the new data, so that updating is not forced.

## Implementation Decisions

- Five features, each in its own slices so each ships on its own: favorites, Saved meals, weight, reminders, common foods. Cloud work for weight and Saved meals goes before any phone build that needs it (cloud before phone, see iphone-build).
- **Favorites**: a set of Food names kept in a small phone-only table, so Foods stay one-per-name as in CONTEXT. A favorite is by name and survives corrections and deleted Entries. Not backed up: wiped on sign-out with the rest of the phone's data. The Add screen shows favorites above "Eaten before", filtered by the same search text.
- **Saved meal** is a new term for CONTEXT.md: a named list of Food snapshots (name, barcode, Calories, Macros, grams) kept as a template that fills new Entries once. It is not a **Meal** (breakfast, lunch, snacks, dinner) and not an Entry. Avoid: recipe, combo, preset.
- **Weight**: one value per local calendar day in kilograms with one decimal; saving again for a day replaces it. Valid range roughly 20 to 400 kg. Kilograms only in this phase. Week gets a Weight card: latest, change over 7 days, 30-day line skipping empty days. Logging lives on that card, with a day picker reusing the existing one.
- **Cloud**: Weights and Saved meals use the existing waiting-changes queue and `/changes` upload, keyed by a stable uid like Entries, with deletes. New cloud tables and a D1 migration. `/log` returns them. The Worker ignores nothing it does not know, and old phone builds that do not send them keep working (user story 45). Sign-in merge (0021) extends to both: uid-based, none duplicated; the phone's weight for a day wins over the account's.
- **Reminders**: one local, repeating-per-day notification scheduled by the app, using the platform's local notification support; no server, no push service, no cost. The app reschedules on open, on foreground and after each save: if today is already a Logged day, the next reminder is tomorrow's. Time and on/off are phone-only settings on Profile. Permission is requested only when switching on; denial leaves the switch off with an explanation. An Android notification channel is created once. This adds a native dependency, so it needs a new native build on both platforms.
- **Logging a Saved meal** uses the same copy path as copying a Meal between days, one transaction, so a failure adds nothing.
- Modules touched: db layer (new tables, merge, wipe, waiting queue), sync, Add screen, Week screen, Profile screen, a pure module for the weight trend, a pure module that decides the next reminder time, and the Worker's accounts and log endpoints.
- **Common foods**: a read-only list of about 300–500 generic Foods per 100 g, bundled in the app from public-domain USDA FoodData Central data (source, license and date recorded in docs). Searched locally beside "Eaten before"; no network, no new dependency. Built-in foods are marked with a green check and cannot be deleted or edited as Foods; the Entry they fill is an ordinary Entry. A user's own food with the same name wins and has no check. Not backed up (it ships with the app).
- Platform rule (ADR 0003): shared code first; only the notification channel setup is platform-specific.

## Testing Decisions

- A good test checks behavior a person would notice (what is listed, what is saved, what comes back after sign-in), not internals.
- Highest seams, preferred over new ones:
  - db tests against the in-memory SQLite test database: favorites survive a Food correction, weights are one per day and replace on save, Saved meals log independent Entries in one transaction, wipe empties the new tables, merge on sign-in does not duplicate.
  - sync tests with a mocked fetch: new changes upload in batches and are confirmed, deletes upload, an old-format cloud log still parses.
  - Worker tests with the test D1 and the real handler: upload and read back weights and Saved meals, per-account isolation, unknown fields from old builds tolerated.
  - Pure logic tests: weight trend (latest, 7-day change, 30-day points, gaps, fewer than 2 points, clock changes), next reminder time (today logged or not, time already passed, clock changes, midnight).
- New seam, proposed at the boundary only: a thin notification adapter (schedule, cancel, ask permission) mocked in tests. Screens are checked by hand on a phone, as in 0016, not by unit tests.
- Prior art: db.test.ts (tests of `mergeCloud` and `restoreCloud`), sync.test.ts, server accounts tests, week.test.ts and streak.test.ts for date logic.

## Out of Scope

- Pounds or stone, and a unit setting.
- Body measurements, photos of progress, goals for weight.
- Reminder per meal, several reminders, or smart timing.
- Push notifications from a server.
- Editing the grams of a Food inside a Saved meal (remove and re-save instead).
- Backing up favorites and the reminder setting.
- Sharing Saved meals between accounts.
- Android camera, themes and TalkBack checks left open in 0019.

## Further Notes

- The repo is public: no secrets, hostnames or tester emails in issues or commits.
- Recent foods already exist as "Eaten before" (0007); this phase adds only favorites on top.
- Needs a version and build number bump for the native notification dependency; follow iphone-build and android-release.
- Suggested order: favorites, Saved meals, weight, reminders, common foods (0038, 0039).
- Indian dishes are thin in USDA data; Estimate still covers them. A list from the Indian Food Composition Tables waits on a license check.
