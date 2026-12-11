<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-wordmark-dark.svg">
  <img src="assets/logo-wordmark.svg" alt="fitmatter" width="330">
</picture>

**A personal food log for iPhone and Android. Scan it, snap it or type it, and see your macros add up.**

![iOS](https://img.shields.io/badge/platform-iOS-111114?logo=apple&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-58-111114?logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-0072B2?logo=typescript&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F0A830?logo=cloudflare&logoColor=white)

</div>

---

## ✨ Features

- 📷 **Barcode scan**: look up packaged food on [Open Food Facts](https://world.openfoodfacts.org), amounts per 100g scale with the grams you eat.
- 🤖 **Photo estimates**: up to 4 photos and an optional note; Claude estimates the name, macros and weight as one Entry.
- 🎯 **Calorie-first Daily goal**: set just calories, or add a macro and the rest fill in (40/30/30 carbs/protein/fat).
- 🍩 **Macro ring**: the day's split of carbs, protein and fat against your goal.
- 🔥 **Streak**: consecutive logged days; an unlogged today never breaks it.
- 📊 **Week view**: calories per day against the goal line.
- 💾 **Backup and restore**: share the whole log as one JSON file, restore it on any phone.
- ☁️ **Cloud copy**: every change is copied to D1 in the background; the phone stays the main copy and works offline.

## ⚙️ How it works

```
 iPhone (Expo, SQLite)  ──HTTPS + shared secret──▶  Cloudflare Worker  ──▶  Claude API
        │                                                 │
        └── Open Food Facts (barcodes)                     └──▶  D1 (cloud copy of the log)
```

The phone holds the log in SQLite and logs offline. The Worker keeps the Claude API key off the phone, runs photo estimates, and stores a copy of the log in D1. See [`docs/adr`](docs/adr) for why, and [`CONTEXT.md`](CONTEXT.md) for the words the app uses (Entry, Food, Meal, Daily goal…).

## 🚀 Getting started

**App**

Put these two in `.env.local` (git-ignored), then:

```bash
npm install
npm run ios
npm test
```

Android needs Android Studio (SDK and an emulator, or a phone with USB debugging). `npx expo run:android --device` builds and installs a debug build; `android/` is generated, like `ios/`.

Shareable Android build: bump `expo.android.versionCode` in `app.json`, then `scripts/android-release.sh`. It signs with `~/.android-keys/fitmatter-upload.jks` (password in the macOS Keychain as `fitmatter-android-keystore`) and writes `~/Downloads/fitmatter-android-<versionCode>.apk`. Back up the key and password: without them no update installs over the app.

| Variable | What it is |
|---|---|
| `EXPO_PUBLIC_BACKEND_URL` | URL of your deployed Worker |
| `EXPO_PUBLIC_BACKEND_SECRET` | Same as the Worker's `APP_SECRET`. Lets Estimate work signed out |

**Server** (`server/`)

```bash
cd server
npm install
npx wrangler secret put APP_SECRET
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler d1 migrations apply fitmatter --remote
npm run deploy
npm test
```

Apply migrations before installing a new app build, so the Worker accepts what the app sends.

## 🗂️ Project layout

| Path | What lives there |
|---|---|
| `App.tsx` | Screen switching |
| `src/screens/` | Home, Week, Add, Food, Estimate, Scan and Goal screens |
| `src/components/` | Macro ring, day bar, food rows, buttons, fields |
| `src/logic/` | Pure logic: macros, goal, entry form, streak, week, backup format |
| `src/data/` | SQLite, sync, Open Food Facts, photos, estimate calls |
| `server/` | Cloudflare Worker, D1 migrations, Claude estimate |
| `docs/` | ADRs and phase plans |

## 🔒 A note on privacy

Your log lives on your phone. Photos and notes go through your Worker to the Claude API only when you ask for an estimate. The shared secret suits a private build for one person; anyone else using the app would need real accounts.
