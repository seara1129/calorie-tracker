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
  components/   buttons, chips, cards, bottom nav, calorie ring, macro tiles, sheet
  screens/      Today, History, Progress, Settings, onboarding
  lib/          dates (DD/MM, en-AU), formatting, routing, storage helpers
public/logo.svg app icon source; PWA icons are generated from it at build time (pwa-assets.config.ts)
```

## Stack

Vite, React, TypeScript, Tailwind CSS v4, vite-plugin-pwa (Workbox), lucide icons, self-hosted fonts (Plus Jakarta Sans, Instrument Serif via Fontsource).

## Status

- [x] M1: scaffold, design system, PWA, GitHub Pages deploy
- [ ] M2: data layer, My Foods, quick add, live Today totals
- [ ] M3: saved meals, recipes, Recent/Frequent, History calendar
- [ ] M4: weight and exercise, Progress charts, weekly summary
- [ ] M5: AFCD food database, barcode scanning
- [ ] M6: export/import, guardrails, offline testing, polish
