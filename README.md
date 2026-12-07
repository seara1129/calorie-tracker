# Calorie Tracker

A personal food, exercise and weight log that runs entirely in the browser as an installable PWA.
No backend, no accounts, no API keys: data stays on the phone (IndexedDB) and the app works offline after the first load.

**Live:** https://seara1129.github.io/calorie-tracker/

## Install it on your phone (do this)

Install to the home screen. Safari can clear a website's data after a week without visits; an installed home screen app is exempt, so this keeps your log safe.

1. Open https://seara1129.github.io/calorie-tracker/ on the phone.
2. **iPhone (Safari):** tap Share, then **Add to Home Screen**.
   **Android (Chrome):** tap the menu, then **Install app** (or use the Install button the app shows).
3. Open it from the home screen icon from then on.

After the first load everything works offline except barcode lookups of new products. New versions install
themselves the next time the app is opened with a connection.

## Backups

Your log only exists on the phone, so back it up now and then: **Settings → Back up now** saves one JSON file with
everything (log, My Foods, recipes, saved meals, weight, exercise, settings). On iPhone this opens the share sheet;
choose **Save to Files** (iCloud Drive keeps it off the phone). On Android it downloads to Downloads. Today shows a
gentle reminder when the last backup is 14 days old.

**Settings → Restore from a backup** opens a file and shows what's in it, then:

- **Merge** adds what's missing. Where both sides have the same record, the most recently edited one wins. Database
  foods saved separately on two phones are joined into one. This phone's settings are kept.
- **Replace** clears this phone and loads the backup exactly.

Either can be undone from the message that appears straight after. Files from a newer app version are refused, and
records that don't look right are listed and skipped rather than imported.

## Local development

```bash
npm install
npm run dev        # http://localhost:5173/calorie-tracker/
npm run build      # typecheck + production build into dist/
npm run preview    # serve dist/ at http://localhost:4173/calorie-tracker/
```

The service worker only runs in production builds. To test offline: `npm run build && npm run preview`, open the
app once so it caches itself, stop the preview server, then reload (or use DevTools → Network → Offline).

## Food database (AFCD)

The built-in database is the FSANZ **Australian Food Composition Database – Release 3** (December 2025), converted
to `src/data/afcd.json` (1,588 foods: name, kcal, protein, carbs, fat per 100 g, or per 100 mL for drinks).
Serving sizes come from FSANZ **AUSNUT 2023 – Food measures**: 1,237 foods have household sizes such as
"medium apple (166 g)", "medium strawberry (19 g)" or "cup (250 ml)", and log as a count of one size.
Both © Food Standards Australia New Zealand, used under CC BY 4.0; FSANZ does not endorse this app.

To regenerate it (for example when a new release comes out):

1. Download **Nutrient profiles (Excel)** from
   https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd/data-files into `data-source/`
   (the folder is gitignored).
2. Download **AUSNUT 2023 – Food measures** from
   https://www.foodstandards.gov.au/science-data/food-nutrient-databases/ausnut/food-measures into `data-source/` too.
   It's optional: without it, foods convert with no serving sizes.
3. Run `npm run afcd` (or `node scripts/convert-afcd.ts "<nutrients.xlsx>" "<measures.xlsx>"` for other file names).

The script finds columns by their header text. It uses *Energy with dietary fibre, equated (kJ)* (the basis Australian
labels use) converted at 1 kcal = 4.184 kJ, and *Available carbohydrate, with sugar alcohols*. Foods on the
"Liquids only per 100 mL" sheet use those values so drinks log in ml.

Measures join on the public food key. Unit-conversion rows are skipped; density rows add a cup where a food has none
(always 250 ml for drinks). A food with no measures borrows whole-item sizes ("apple", "potato") from a sibling that
differs only in variety and is cooked the same way. Each food keeps up to 8 sizes, with a usual one (medium or regular
where there is one) as the default.

A database food is saved to My Foods the first time you log it, so it works offline and logs in one tap after that.

## Barcodes

Scanning uses the native BarcodeDetector where the browser has it (Android Chrome) and ZXing otherwise (iOS Safari).
A scanned code is checked against My Foods first, which works offline. New codes are looked up on Open Food Facts
(online only); the result opens in the food form to check against the label before saving, and the barcode is saved
with it so the next scan works offline. If the product isn't found, or you're offline, the form opens empty with the
barcode attached. Browsers can't set User-Agent, so requests identify the app with an `X-User-Agent` header (which
Open Food Facts accepts); only the barcode is sent. Product data: Open Food Facts, Open Database License (ODbL).

## Healthy guardrails

- The streak (flame on Today, card on Progress) counts days in a row with anything logged. It rewards logging, not
  eating less, and today only counts once something is logged.
- Going over target turns the ring a calm grey and says "over". No red, no warnings.
- A calm, dismissible note suggests checking in with a doctor if the daily target is under 1,200 kcal, or if the
  weight trend has fallen by more than 1% a week in each of the last two weeks (needs a recent weigh-in and at least
  two weigh-ins in each week, so gaps and one-off readings don't trigger it).

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, which builds the app and publishes `dist/` to GitHub Pages.
Vite's `base` is `/calorie-tracker/` to match the project site URL.

## Project layout

```
src/
  styles/       design tokens (colours sampled from the reference design), fonts, Tailwind
  db/           Dexie (IndexedDB) schema and data hooks: foods (incl. recipes), entries, saved meals,
                weigh-ins, exercise, settings
  data/afcd.json Australian food database (generated by scripts/convert-afcd.ts)
  data/met.json MET values for common activities (2024 Adult Compendium of Physical Activities)
  components/   buttons, chips, fields, cards, bottom nav, calorie ring, sheets, toast
  components/add/  add-food screen: search, Recent/Frequent, amount, quick add, food form, recipes, saved meals
  components/backup/  back up, restore (merge/replace) and the 14-day reminder
  screens/      Today, History (month calendar), Progress (weight chart, weekly summary), Settings
  lib/          nutrition maths (kcal/kJ, rescaling), weight trend (7-day EMA), guardrails (streaks, check-in
                notes), dates (DD/MM, en-AU), routing
public/logo.svg app icon source; PWA icons are generated from it at build time (pwa-assets.config.ts)
```

## Data

Everything lives in IndexedDB on the device (Dexie). Energy is stored in kcal; kJ is only for display and entry
(1 kcal = 4.184 kJ). Each logged entry keeps a snapshot of the food's nutrition, so editing or removing a food
never changes past days, and changing an entry's amount rescales it from that snapshot. Records use UUIDs so
backups from different devices merge without clashes. The backup file (`src/db/backup.ts`) has a `format` number;
bump it and teach `parseBackup` the old layout if the file shape ever changes.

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
- [x] M5: AFCD food database, barcode scanning
- [x] M6: backup and restore, guardrails (streaks, check-in notes), offline testing, polish
