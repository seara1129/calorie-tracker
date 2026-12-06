# Calorie Tracker

A personal food, exercise and weight log that runs entirely in the browser as an installable PWA.
No backend, no accounts, no API keys: data stays on the phone (IndexedDB) and the app works offline after the first load.

**Live:** https://seara1129.github.io/calorie-tracker/

## Install it on your phone (do this)

Install to the home screen. Safari can clear a website's data after a week without visits; an installed home screen app is exempt, so this keeps your log safe.

- **iPhone (Safari):** tap Share, then **Add to Home Screen**.
- **Android (Chrome):** tap the menu, then **Install app**.

## Local development

```bash
npm install
npm run dev        # http://localhost:5173/calorie-tracker/
npm run build      # typecheck + production build into dist/
npm run preview    # serve dist/ at http://localhost:4173/calorie-tracker/
```

The service worker only runs in production builds, so test offline behaviour with `build` + `preview`.

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, which builds the app and publishes `dist/` to GitHub Pages.
Vite's `base` is `/calorie-tracker/` to match the project site URL.

## Project layout

```
src/
  styles/       design tokens (colours sampled from the reference design), fonts, Tailwind
  db/           Dexie (IndexedDB) schema and data hooks: foods (incl. recipes), entries, saved meals,
                weigh-ins, exercise, settings
  data/met.json MET values for common activities (2024 Adult Compendium of Physical Activities)
  components/   buttons, chips, fields, cards, bottom nav, calorie ring, sheets, toast
  components/add/  add-food screen: search, Recent/Frequent, amount, quick add, food form, recipes, saved meals
  screens/      Today, History (month calendar), Progress (weight chart, weekly summary), Settings, onboarding
  lib/          nutrition maths (kcal/kJ, rescaling), weight trend (7-day EMA), dates (DD/MM, en-AU), routing
public/logo.svg app icon source; PWA icons are generated from it at build time (pwa-assets.config.ts)
```

## Data

Everything lives in IndexedDB on the device (Dexie). Energy is stored in kcal; kJ is only for display and entry
(1 kcal = 4.184 kJ). Each logged entry keeps a snapshot of the food's nutrition, so editing or removing a food
never changes past days, and changing an entry's amount rescales it from that snapshot. Records use UUIDs so
exports from different devices can be merged later.

Recipes are My Foods items (per serving) that also keep their ingredients; saved meals are groups of items
logged together. Exercise energy is estimated as MET × latest body weight (kg) × hours, and can be overridden; it only
raises the day's budget if that setting is on. Weight shows a 7-day exponential moving average as the trend.
Schema changes go in a new `db.version(n)` in `src/db/db.ts`; Dexie upgrades existing
devices automatically.

## Stack

Vite, React, TypeScript, Tailwind CSS v4, Dexie, Recharts, vite-plugin-pwa (Workbox), lucide icons, self-hosted fonts (Plus Jakarta Sans, Instrument Serif via Fontsource).

## Status

- [x] M1: scaffold, design system, PWA, GitHub Pages deploy
- [x] M2: data layer, My Foods, quick add, live Today totals, targets, kcal/kJ
- [x] M3: saved meals, recipes, Recent/Frequent, History calendar
- [x] M4: weight and exercise, Progress charts, weekly summary
- [ ] M5: AFCD food database, barcode scanning
- [ ] M6: export/import, guardrails, offline testing, polish
