# BrickMate UK

**An offline-first Progressive Web App for UK bricklayers** — quoting, material take-off, setting-out maths and pocket site tools in your pocket, with or without signal.

[![PWA](https://img.shields.io/badge/PWA-offline--first-F59E0B?style=flat-square)](#)
[![No build step](https://img.shields.io/badge/build-none%20required-22c55e?style=flat-square)](#)
[![No dependencies](https://img.shields.io/badge/runtime_dependencies-none-22c55e?style=flat-square)](#)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](#license)

---

## Table of contents

- [What it is](#what-it-is)
- [Screenshots](#screenshots)
- [Features](#features)
- [Quick start](#quick-start)
- [Installing as an app](#installing-as-an-app)
- [User guide](#user-guide)
  - [Quote tab](#quote-tab)
  - [Tools tab](#tools-tab)
  - [Gauge tab](#gauge-tab)
  - [Photos tab](#photos-tab)
  - [Jobs tab](#jobs-tab)
  - [Cost & price settings](#cost--price-settings)
  - [Help tab](#help-tab)
- [Calculation reference](#calculation-reference)
- [Data & storage](#data--storage)
- [Offline architecture](#offline-architecture)
- [Permissions](#permissions)
- [Developer guide](#developer-guide)
  - [Project structure](#project-structure)
  - [API reference](#api-reference)
  - [Adding a calculation](#adding-a-calculation)
  - [Changing the assumptions](#changing-the-assumptions)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)
- [Privacy](#privacy)
- [Roadmap](#roadmap)
- [License](#license)

---

## What it is

BrickMate UK is a single-folder, dependency-free PWA built for people who work in brickwork and need answers **on a building site**, not at a desk. There is no account, no server and no build step — the whole app is a handful of small files (four JavaScript modules plus the HTML, CSS, manifest and service worker) that run entirely in the browser.

It is designed around three realities of the job:

1. **You have no signal.** The entire app shell is precached by a service worker, so every calculation, the spirit level, your jobs and your photos work with the network switched off.
2. **You need the answer in seconds, not minutes.** The quote estimator takes length and height and returns a full material take-off — bricks, packs, cement, sand, ties and DPC — with wastage already applied.
3. **The maths has to be right.** Brick counts, mortar volumes and story-pole courses are calculated from UK standard assumptions (65 mm brick, 10 mm bed joint, 60 bricks/m²) and are covered by an automated test suite.

> **Not a substitute for a quantity surveyor.** The figures are a fast, reliable estimating aid built on standard rules of thumb. Always sanity-check against your own rates and the manufacturer's data for the products you are actually using.

---

## Screenshots

| Quote | Tools | Gauge |
|---|---|---|
| ![Quote tab](docs/screenshots/quote.png) | ![Tools tab](docs/screenshots/tools.png) | ![Gauge tab](docs/screenshots/gauge.png) |

| Photos | Jobs |
|---|---|
| ![Photos tab](docs/screenshots/photos.png) | ![Jobs tab](docs/screenshots/jobs.png) |

---

## Features

### Quote & material take-off
- Wall construction presets: **Half Brick** (60/m²), **One Brick** (120/m²) and **Cavity** (60/m² bricks + 10/m² blocks + ties)
- Takes length, height and openings; returns net area, brick and block counts **with wastage applied**, merchant packs, mortar volume, cement bags, sand jumbo bags, wall ties and DPC
- Three mortar mixes with the correct exposure guidance: **4:1** general/facing, **3:1** severe exposure/below DPC, **5:1** internal
- Estimated labour in days and hours, calculated from configurable bricklaying and blocklaying rates
- Save any quote as a job, or print it to PDF (a dedicated print stylesheet is included)

### Digital spirit level
- Separate level and plumb vial bubbles driven by the device's orientation sensor
- Shows a **fall per metre** figure — the number you actually need on site (e.g. `Fall: 12.4 mm/m`)
- Detects **plumb** and **level** states automatically
- **Calibrate** sets the short-edge level vial to zero on a known level surface
- Optional haptic and audio feedback when it reaches level

### Story-pole / gauge calculator
- Given a target wall height, works out the number of courses and the **exact bed joint** needed to hit that height
- Flags when the resulting joint falls outside the normal 8–13 mm tolerance
- Produces a course-by-course list you can mark up, with **DPC / Lintel / Cill / Opening** tags so you can flag features at set-out stage

### Site photos
- In-app camera with **automatic watermark** (date, time and tag) so photos stand up as dated evidence
- Five tags: General, Before, After, Defect, Materials
- Optional notes are stored with photos; a date-ordered gallery lets you browse full-size images

### Jobs & daywork
- Saved jobs with a live summary of area, brick count and labour days
- Daywork log for extras (description, cost, date)
- **JSON backup and restore** — export everything to a file, re-import it on another device

### Cost & price settings
- A sixth bottom-nav tab stores unit cost and customer selling prices locally
- Material rates cover bricks, blocks, cement bags, sand bags, wall ties and DPC rolls
- Separate brick and block productivity rates support units per hour/workday or time per 1,000 units
- Workday length and labour cost/selling rates per workday are configurable
- Quote output includes estimated cost, selling subtotal, VAT and gross profit

### Works without a signal
- Service worker precaches the whole app shell
- All calculations are client-side
- Weather is cached on a network-first basis, so a recent reading is still shown offline

---

## Quick start

The app is static — any web server will do.

```bash
# Python (already installed on most systems)
cd bricklayers-pwa
python3 -m http.server 8000

# or Node
npx serve .
```

Then open **<http://localhost:8000>**.

> ### ⚠️ Why you must use a server, not `file://`
> Browsers **do not allow service workers on `file://` origins**. Opening `index.html` directly from disk works for every calculation and all your data, but **offline caching and installability will not work**. The app detects this and logs a message to the console rather than failing silently.

**To deploy:** upload the whole folder to any static host — GitHub Pages, Netlify, Vercel, Cloudflare Pages, or your own web space. There is no build step and no server-side code.

**To run on your phone:** serve it over your local network (`python3 -m http.server 8000 --bind 0.0.0.0`) and visit `http://<your-pc-ip>:8000` from the phone. For real offline use, deploy it to HTTPS and install it.

---

## Installing as an app

### Android (Chrome / Edge)
1. Open the app URL
2. Chrome may show an **"Install app"** banner — tap it, or use the ⋮ menu → **Install app**
3. The app launches full-screen with no browser chrome

### iOS (Safari)
1. Open the app URL in **Safari** (not Chrome — iOS only installs PWAs from Safari)
2. Tap the **Share** button → **Add to Home Screen**
3. Launch from your home screen

> iOS requires the motion sensor permission to be requested from a user tap, so the **"Start level"** button on the Tools tab must be pressed the first time.

### Desktop (Chrome / Edge)
1. Open the app URL
2. Look for the install icon in the address bar, or use the ⋮ menu → **Install BrickMate UK**

### App shortcuts
Once installed, the **New Quote** and **Site Tools** shortcuts are available from the app's long-press menu on Android and from the app switcher on desktop. They deep-link straight to the relevant tab via `#tab-quote` and `#tab-tools`.

---

## User guide

The app has seven tabs, reachable from the bar along the bottom of the screen. On narrow screens, swipe the bar horizontally to reach every tab.

### Quote tab

The main estimating screen.

| Step | What to do |
|------|------------|
| 1 | **Pick a wall construction** — Half Brick, One Brick or Cavity. The active choice is outlined in amber. |
| 2 | Enter **Wall length** and **Wall height** in metres. |
| 3 | Enter the **total area of openings** (doors, windows) in m² — or leave it at `0`. |
| 4 | Adjust **Wastage %** if you need it. The default is **7.5%**, which is a sensible general allowance. |
| 5 | Choose a **Mortar mix ratio** (see the table in [Calculation reference](#mortar-mixes)). |
| 6 | Tap **Generate Quote**. |

The **Material Take-off** panel then lists:

- **Net wall area** — length × height, minus openings; displayed rounded down to one decimal place
- **Construction** — the preset you selected
- **Bricks** — including wastage
- **Brick packs** — at 450 bricks per merchant pack
- **Inner leaf blocks** — cavity walls only
- **Mortar volume** and the mix used; volume is displayed rounded down to one decimal place
- **Cement** — bags and total kilograms
- **Sand** — jumbo bags and total kilograms
- **Wall ties** — cavity walls only
- **DPC** — rolls and metres of roll
- **Estimated labour** — in days and hours

From here you can:

- **Save as Job** — enter a job title before saving; change the title when editing a saved job
- **Print** — opens the browser print dialogue, which produces a clean, black-on-white PDF (the print stylesheet hides the app chrome and nav bar, and prints only the quote panel)
- Each non-zero material line shows its quantity × configured selling rate, and labour shows days × daily selling rate. Materials and Labour subtotals are shown separately; the quote summary retains estimated cost, VAT, profit and total.

> **Tip:** wastage is applied to the brick and block counts only — not to mortar. Mortar is driven by wall area, so it is already a volume-based figure.

---

### Tools tab

#### Digital Spirit Level

Two independent vial bubbles use the device's orientation sensors: the short-edge vial checks level, while the long-edge vial checks plumb. Hold the relevant phone edge against the surface being checked.

| Readout | Meaning |
|---------|---------|
| Level vial `0.0°` / `Level` | The phone's short edge is within 1° of horizontal |
| Plumb vial `0.0°` / `Plumb` | The phone's long edge is within 1° of vertical |
| `Out of level` / `Out of plumb` | The matching phone edge is outside its 1° tolerance |
| `Fall: x mm/m` | How far the level edge runs over one metre — **the figure you need for setting out a fall** |

**Calibrate** sets the level vial's current reading as zero. Place the phone's short edge on a known level surface before calibrating. The plumb vial continues to use gravity as its vertical reference.

**Vibrate: On** gives a short haptic buzz when the level reaches zero. **Sound: On** plays an 880 Hz beep. Both are useful when your eyes are on the wall rather than the screen.

The sensor stops automatically when you leave the tab, which saves battery. It starts again automatically when you return — except on iOS, where the first activation needs the **"Start level"** tap.

#### Site weather

Tap **Refresh local weather** to fetch current conditions for your location from [Open-Meteo](https://open-meteo.com) (no API key required). The app shows:

- **Now** — temperature and condition
- **Overnight min** — the frost check
- **Wind** — km/h
- **Rainfall** — mm

A banner at the top of the app then warns you about site hazards:

| Severity | Trigger | Message |
|----------|---------|---------|
| 🔴 Danger | Overnight minimum **≤ 2 °C** | Frost risk — mortar will not set; protect fresh work |
| 🟠 Warning | Rainfall **> 0.5 mm** | Cover fresh work and protect openings |
| 🟠 Warning | Wind **> 40 km/h** | Secure scaffold and loose materials |
| 🟢 Clear | None of the above | Good working conditions |

> The frost warning is the important one. Below about 2 °C cement will not hydrate properly, so brickwork laid in freezing conditions can fail later. If the banner is red, do not lay.

Location is only requested when you ask for weather, and the coordinates are sent to Open-Meteo — they are never stored by the app.

---

### Gauge tab

The story-pole calculator.

1. Enter the **target wall height in millimetres** (e.g. `2250`).
2. Optionally change the **brick height** (default `65` mm) and **nominal bed joint** (default `10` mm).
3. Tap **Calculate Story Pole**.

You get:

| Result | Meaning |
|--------|---------|
| **Courses** | How many bricks high the wall is |
| **Bed joint** | The **adjusted** joint thickness needed to hit your target height exactly |
| **Nominal course** | Brick height + nominal joint (75 mm by default) |
| **Achieved height** | The height you will actually get using the adjusted joint |

A badge shows **Within tolerance** (green, 8–13 mm) or **Outside tolerance** (amber). If the joint comes out very thin or very thick, you have a choice to make: change the number of courses, or accept a different joint.

The **course list** below is your marking-out schedule — each row shows the course number and the height of the top of that course. Tap a tag (**DPC**, **Lintel**, **Cill** or **Opening**), then tap a course to mark it; the tag appears against that course. It is highlighted in amber so you can see at a glance where the feature levels are. Tap a tagged course again to remove the tag.

> **Worked example:** a 2250 mm wall with 65 mm bricks gives **30 courses at a 10.0 mm joint** — a clean result. A 1000 mm wall gives **13 courses at an 11.9 mm joint**, still inside tolerance.

---

### Photos tab

1. Tap **Start camera** and grant camera access.
2. Pick a tag (General, Before, After, Defect, Materials).
3. Optionally enter a note, then tap **Capture photo**.

Each photo is stamped with a watermark reading `BrickMate UK`, the date and time, and the tag, then saved to the device with its note. The gallery is sorted newest first. Tap a thumbnail to view it full size, then use the arrows, keyboard arrow keys or a swipe to browse photos in date order. Tap the ✕ on a thumbnail to delete it.

The camera is released automatically when you leave the tab.

> Photos are stored as JPEG data URLs inside IndexedDB, so they take up real space in the browser's storage quota. Export your backup regularly if you take a lot of them.

---

### Jobs tab

#### Active Jobs
Every quote you save appears here with its date, area (to one decimal place), brick count and labour days. Tap **Open / edit quote** to revisit it in the quote tab, change its title, measurements or options, then choose **Update saved quote** to save changes to that job. **Cancel editing** exits without changing the saved job. Tap **Delete** to remove one.

Quotes saved before original quote inputs were recorded can still be opened; the saved wall area is retained and shown as a 1 m-high wall. Check the dimensions before updating these older quotes.

#### Daywork Log
Record extras — a description, the cost (£) and the date. The date defaults to today. Entries are listed newest first with their cost on the right, and can be removed with the ✕ button.

#### Backup

| Button | What it does |
|--------|--------------|
| **Export data** | Downloads a JSON file (`brickmate-backup-YYYY-MM-DD.json`) containing all jobs, photos, daywork entries and settings |
| **Import data** | Restores from a backup file. **This replaces everything currently in the app**, so you are asked to confirm first |

> **Back up before you clear your browser data.** Stored data lives in IndexedDB, which the browser will wipe if you clear site data, uninstall the app, or use private browsing.

---

### Help tab

The Help tab gives in-app instructions for quote pricing and job titles, editing saved jobs and backups, the separate level and plumb vials, weather, the gauge calculator, photo notes and the newest-first gallery, and offline data storage.

---

## Calculation reference

Every constant used by the app is defined at the top of `js/calculators.js` so it can be adjusted in one place.

### Base assumptions

| Constant | Value | Note |
|----------|-------|------|
| Standard UK brick | 215 × 102.5 × 65 mm | `UK_BRICK` — 65 mm is the course height |
| Standard UK block | 440 × 215 × 100 mm | `UK_BLOCK` |
| Standard bed joint | 10 mm | Gives a 75 mm course |
| Half brick (single skin) | 60 bricks/m² | `BRICK_RATES.HALF_BRICK` |
| One brick (solid) | 120 bricks/m² | `BRICK_RATES.ONE_BRICK` |
| Cavity inner leaf | 10 blocks/m² | `BRICK_RATES.CAVITY_INNER_BLOCKS` |
| Wall ties | 2.5 /m² | Cavity walls only |
| Cement bag | 25 kg | `CEMENT_BAG_KG` |
| Sand jumbo bag | 850 kg | `SAND_BAG_KG` |
| Cement density | 1440 kg/m³ | `CEMENT_DENSITY_KG_PER_M3` |
| Sand density | 1700 kg/m³ | `SAND_DENSITY_KG_PER_M3` |
| Bricks per merchant pack | 450 | `BRICKS_PER_PACK` |
| DPC roll length | 400 m | `DPC_ROLL_LENGTH_M` |
| Mortar per brick | 0.0015 m³ | ≈ 75 mm course including joint |

### Brick rate

```
netAreaM2  = max(0, lengthM × heightM − openingsM2)
netBricks  = ceil(netAreaM2 × bricksPerM2)
netBlocks  = ceil(netAreaM2 × 10)      ← cavity walls only
```

`bricksPerM2` is **120** for One Brick and **60** for Half Brick and Cavity. A cavity wall still needs a full facing leaf of bricks; the blockwork is counted separately.

### Wastage

```
wastageFactor = 1 + (wastagePct / 100)
bricks        = ceil(netBricks × wastageFactor)
blocks        = ceil(netBlocks × wastageFactor)
packs         = ceil(bricks / 450)
```

Wastage is applied to bricks and blocks only. Mortar is driven by wall area, so it is already a volume-based figure.

### Mortar mixes

The ratio is by volume, cement : sand. The `cement` value is the **cement fraction of the mix**.

| Mix | Cement | Sand | Use |
|-----|--------|------|-----|
| **4:1** | 0.25 | 1.0 | General / facing brickwork |
| **3:1** | 0.333 | 1.0 | Severe exposure, below DPC, engineering brickwork |
| **5:1** | 0.167 | 1.0 | Internal, sheltered work |

### Mortar, cement and sand

```
mortarVolumeM3   = netAreaM2 × bricksPerM2 × 0.0015
totalParts       = mix.cement + mix.sand
cementVolumeM3   = mortarVolumeM3 × mix.cement / totalParts
sandVolumeM3     = mortarVolumeM3 × mix.sand   / totalParts

cementKg         = cementVolumeM3 × 1440
cementBags       = ceil(cementKg / 25)
sandKg           = sandVolumeM3 × 1700
sandJumboBags    = ceil(sandKg / 850)
```

**Worked example** — a 10 m × 2.1 m half-brick wall at 4:1:

| Quantity | Working | Result |
|----------|---------|--------|
| Net area | 10 × 2.1 | 21 m² |
| Net bricks | 21 × 60 | 1,260 |
| Bricks + 7.5% | 1,260 × 1.075 | **1,355** (4 packs) |
| Mortar | 21 × 60 × 0.0015 | 1.89 m³ |
| Cement | 1.89 × 0.2 × 1440 | 544 kg → **22 bags** |
| Sand | 1.89 × 0.8 × 1700 | 2,570 kg → **4 jumbo bags** |
| DPC | 21 × 2 | 42 m → **1 roll** |
| Labour | 21 m² × 120 min ÷ 60 ÷ 8 h | **5.3 days** |

### Ties and DPC

```
wallTies      = ceil(netAreaM2 × 2.5)      ← cavity walls only, 0 otherwise
dpcRollLength = ceil(netAreaM2 × 2.0)      ← metres of roll
dpcRolls      = ceil(dpcRollLength / 400)  ← standard 400 m rolls
```

### Labour

Settings let you configure a laying rate separately for bricks and blocks. Choose units per hour, units per workday, hours per 1,000 units or workdays per 1,000 units. The app estimates time from net brick and block counts (wastage is not treated as laying work), adds both times, then converts the total to workdays using the configured workday length.

| Rate unit | Hours for quantity `q`, rate `r`, workday `h` |
|-----------|-----------------------------------------------|
| Units per hour | `q ÷ r` |
| Units per workday | `(q ÷ r) × h` |
| Hours per 1,000 units | `(q ÷ 1,000) × r` |
| Workdays per 1,000 units | `(q ÷ 1,000) × r × h` |

Defaults are 240 bricks and 100 blocks per 8-hour workday; adjust them to suit your crew. The result is never less than **0.5 workdays** and is rounded to one decimal place. The calculator also retains its `perM2`, `per1000` and `perDay` modes for other callers.

### Story pole / gauge

A story pole is marked in courses, where one course = one brick plus its bed joint. Several course counts can hit a target height exactly, each needing a different joint, so the calculator tries the plausible candidates and keeps the one whose joint sits closest to nominal.

```
courseHeightMm  = brickHeightMm + jointThicknessMm      ← 75 mm nominal
adjustedJointMm = targetHeightMm / N − brickHeightMm    ← joint for N courses
achievedHeight  = N × (brickHeightMm + adjustedJointMm) ← equals the target
```

Course counts from `floor(nominalCourses) − 1` to `ceil(nominalCourses) + 1` are considered; any that would need a negative joint is rejected.

**Bed joint tolerance: 8–13 mm** (nominal 10 mm). Outside that range the app shows an amber **Outside tolerance** badge.

The course list gives the cumulative height of the top of each course, which is what you mark on the pole.

### Spirit level

The horizontal vial follows the calibrated `gamma` reading (the phone's short edge), and the vertical vial measures the `beta` angle's distance from 90° (the phone's long edge). Both report level/plumb within 1°. Fall per metre is `tan(level angle in radians) × 1000`. Calibrate resets only the horizontal vial; the plumb vial remains referenced to gravity.

### Arch calculator

`calculateArch()` is available in the API for segmental arch work but is not yet wired to a tab. It returns the radius, inner and outer arc lengths and an approximate voussoir count for a given span, rise and joint thickness.

---

## Data & storage

Everything is stored **on your device**. There is no account and nothing is uploaded.

### IndexedDB schema

Database name `brickmate_db`, version `1`.

| Store | Key | Indexes | Holds |
|-------|-----|---------|-------|
| `jobs` | `id` | `date` | Saved quotes — name, date, status and the full take-off in `details` |
| `photos` | `id` | `jobId`, `date` | Watermarked JPEG data URLs with tag and optional note |
| `daywork` | `id` | `jobId`, `date` | Extras — description, cost, date |
| `settings` | `key` | — | Key/value settings, e.g. the rate card |

Records are given an `id` automatically (`job_<timestamp>`, `photo_<timestamp>`, `daywork_<timestamp>`) and a `date` if you did not supply one.

### Backup file format

`Export data` produces a JSON file shaped like this:

```json
{
  "version": 1,
  "exportedAt": "2026-11-24T10:15:00.000Z",
  "jobs": [ { "id": "job_...", "name": "Garden wall", "date": "...", "details": { } } ],
  "photos": [ { "id": "photo_...", "data": "data:image/jpeg;base64,...", "tag": "Before", "note": "Optional site notes", "date": "..." } ],
  "daywork": [ { "id": "daywork_...", "desc": "Extra footing course", "cost": 120.5, "date": "..." } ],
  "settings": { }
}
```

`importAll()` validates the `version` field and refuses anything without it, so a random JSON file cannot silently wipe your data. On import it **clears all four stores first**, then writes the incoming records back.

### Settings fallback

`getSetting()` and `setSetting()` write to IndexedDB, and transparently fall back to `localStorage` (prefixed `brickmate_setting_`) if IndexedDB is unavailable — for example in private browsing on some browsers. `clearAll()` wipes both.

---

## Offline architecture

The service worker (`sw.js`) uses a **route-based caching strategy**:

| Request | Strategy | Behaviour |
|---------|----------|-----------|
| App shell (HTML, CSS, JS, icons, manifest) | **Cache-first** | Served from the precache instantly; a network copy is cached for later |
| `api.open-meteo.com` | **Network-first** | Always tries the network, falls back to the cached response, then to a `503 {error: "offline"}` JSON body |
| Navigation requests | Cache-first, then fallback | If offline and not cached, falls back to the cached `index.html` |

### Cache lifecycle

1. **Install** — each asset in `STATIC_ASSETS` is cached individually. If one file fails, the rest still cache and a warning is logged, so a single missing asset can never abort the install.
2. **Activate** — every cache that is not the current `CACHE_NAME` is deleted, then the worker claims open clients.
3. **Fetch** — routed as above.

The cache is named `brickmate-v11`. **When you change any file, bump `CACHE_NAME`** in `sw.js` (e.g. to `brickmate-v12`) so clients pick up the new version. Old caches are removed automatically on activation.

### Verified behaviour

The test suite drives the real app in headless Chrome, cuts the network at the browser level, reloads, and confirms that the app shell still renders and that quotes still calculate. All of the following are precached:

`./` · `index.html` · `styles.css` · `manifest.json` · `js/db.js` · `js/calculators.js` · `js/sensors.js` · `js/app.js` · `icons/icon-192x192.png` · `icons/icon-512x512.png` · `icons/icon-192x192-maskable.png` · `icons/icon-512x512-maskable.png`

> The `icons/*.svg` files are present in the repo for crisp scaling, but only the PNG variants are precached.

---

## Permissions

The app asks for nothing until you use the feature that needs it.

| Permission | When it is requested | Used for |
|------------|----------------------|----------|
| **Motion sensor** | When you open the Tools tab (or tap "Start level") | The digital spirit level |
| **Camera** | When you tap "Start camera" | Site photos |
| **Location** | When you tap "Refresh local weather" | Local weather and frost risk |

All three are optional — the rest of the app works without any of them, and declining simply disables that one feature.

> **iOS note:** the motion sensor permission **must** be requested from a user tap, so the "Start level" button is used for the first activation. After that the level starts automatically when you open the Tools tab.

---

## Developer guide

### Project structure

```
bricklayers-pwa/
├── index.html              # App shell: all five tab panels + script tags
├── styles.css              # All styling, incl. dark/light themes and print rules
├── manifest.json           # PWA manifest: name, icons, shortcuts
├── sw.js                   # Service worker: precache + routing strategies
├── icons/
│   ├── icon-192x192.png            ├── icon-512x512.png
│   ├── icon-192x192-maskable.png   ├── icon-512x512-maskable.png
│   └── (matching .svg variants)
├── docs/
│   └── screenshots/        # Images used by this README
└── js/
    ├── db.js               # IndexedDB wrapper  → window.DB
    ├── calculators.js      # Pure maths          → window.Calculators
    ├── sensors.js          # Device hardware     → window.Sensors
    └── app.js              # UI wiring           (no global namespace)
```

**Load order matters** — the scripts are plain classic scripts sharing one global scope, and they are loaded in this order in `index.html`:

```html
<script src="js/db.js"></script>
<script src="js/calculators.js"></script>
<script src="js/sensors.js"></script>
<script src="js/app.js"></script>
```

> ### ⚠️ Global scope rules
> Classic scripts share a **single global lexical scope**. Declaring the same `let` or `const` name in two files is a **fatal `SyntaxError`** that silently kills the whole file — and with it the entire app. Keep top-level names unique across `db.js`, `calculators.js`, `sensors.js` and `app.js`. The test suite checks this automatically.

Each module exposes a namespace object so the UI never reaches into internals:

```js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { /* ... */ };   // Node / CommonJS
} else {
  window.Calculators = { /* ... */ };
}
```

`app.js` is the only file that touches the DOM. The other three are pure logic and are independently testable.

### API reference

#### `window.Calculators`

| Function | Returns |
|----------|---------|
| `calculateQuote({ lengthM, heightM, openingsM2, wastagePct, mortarMix, preset })` | Full material take-off |
| `calculateGauge({ targetHeightMm, brickHeightMm, jointThicknessMm })` | Courses, adjusted joint, course-by-course list |
| `calculateArch({ spanMm, riseMm, jointThicknessMm })` | Radius, arc lengths, voussoir count |
| `estimateLabourDays({ bricks, blocks, labourMode, brickProductivityRate, brickProductivityUnit, blockProductivityRate, blockProductivityUnit, hoursPerDay })` | Estimated workdays, rounded to one decimal |
| `calculateWallArea(lengthM, heightM, openingsM2)` | Net area in m² |
| `getBrickCount(areaM2, preset)` / `getBlockCount(areaM2, preset)` | Counts before wastage |
| `roundUp(value)` | Ceiling, tolerant of floating-point noise |

Constants: `UK_BRICK`, `UK_BLOCK`, `BRICK_RATES`, `MORTAR_MIXES`, `SAND_BAG_KG`, `CEMENT_BAG_KG`, `WALL_TIES_PER_M2`, `DPC_ROLL_COVERAGE_M2_PER_M`, `DPC_ROLL_LENGTH_M`, `CEMENT_DENSITY_KG_PER_M3`, `BRICKS_PER_PACK`, `BRICKS_PER_DAY`, `MINUTES_PER_M2`, `HOURS_PER_DAY`.

#### `window.DB`

| Function | Purpose |
|----------|---------|
| `openDB()` | Opens (and upgrades) the database |
| `saveJob(job)` / `getJobs()` / `deleteJob(id)` | Jobs |
| `savePhoto(photo)` / `getPhotos(jobId?)` / `deletePhoto(id)` | Photos |
| `saveDaywork(entry)` / `getDaywork(jobId?)` / `deleteDaywork(id)` | Daywork |
| `getSetting(key, fallback)` / `setSetting(key, value)` | Settings, with localStorage fallback |
| `exportAll()` / `importAll(data)` / `clearAll()` | Backup and restore |

#### `window.Sensors`

| Function | Purpose |
|----------|---------|
| `requestOrientationPermission()` | Resolves `true` if motion access is allowed |
| `startLevel()` / `stopLevel()` | Attach/detach the orientation listener |
| `calibrateLevel()` | Set the current level-vial reading as zero |
| `toggleVibration(on)` / `toggleAudio(on)` | Feedback when level |
| `initCamera()` / `stopCamera()` | Camera stream lifecycle |
| `takePhoto(tag)` | Capture a watermarked JPEG data URL |
| `getLocation()` | Promise wrapper around `navigator.geolocation` |
| `getLocalWeather()` | Open-Meteo conditions + frost/rain/wind flags |
| `describeWeatherCode(code)` | WMO code → label and icon |

### Adding a calculation

1. Write a pure function in `js/calculators.js` — no DOM access.
2. Add it to **both** export objects (the `module.exports` branch and the `window.Calculators` branch).
3. Call it from `js/app.js` via `window.Calculators.yourFunction(...)`.
4. Render the result into a tab panel.
5. Add a test case.

### Changing the assumptions

Material prices and brick/block laying productivity are editable in the Settings tab. Constants at the top of `js/calculators.js` define calculation defaults such as `BRICK_RATES`, `MORTAR_MIXES` and `WALL_TIES_PER_M2`; update the [Calculation reference](#calculation-reference) when changing those assumptions.

---

## Testing

The app has **no runtime dependencies**, and the test suite has none either — it is driven with the Python standard library plus the browser's own DevTools Protocol.

| Suite | What it covers |
|-------|----------------|
| **Syntax scan** | Tokenizer-based check of every JS file — balanced brackets, no unterminated strings, template literals or comments |
| **Calculator tests** | Quote and gauge maths, edge cases, mortar mix ordering, and a 101-height sweep confirming every story pole hits its target exactly |
| **DB tests** | Store/index integrity, settings fallback, and a full export → wipe → import round trip |
| **Wiring tests** | Exported API surfaces, argument and field names between modules, DOM IDs, script order, duplicate global declarations, precached asset existence |
| **Browser tests** | The real app in headless Chrome — form submissions, IndexedDB round trip, camera capture with watermark, service worker activation and precache, and a full **offline reload with the network cut** |

```bash
python3 test_calc.py       # calculator maths
python3 test_db.py         # storage layer
python3 test_wiring.py     # module wiring
python3 browser_test.py    # end-to-end in headless Chrome
```

The browser suite serves the app over HTTP on a random port (so the service worker can register) and drives it through the DevTools Protocol with a small hand-rolled WebSocket client — no Playwright or Selenium required.

> The test scripts live outside the app folder so they never ship to users. Keep them in a separate `tests/` directory if you fork this.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| **App works but will not install / no offline** | Served over `file://` | Serve over HTTP. Service workers are not permitted on `file://` |
| **"Storage unavailable — data will not be saved"** | IndexedDB blocked (private browsing, disabled cookies) | Use a normal window; the app still calculates, it just cannot save |
| **Data disappeared** | Browser site data cleared, app uninstalled, or private browsing | Restore from a backup file. **Export regularly** |
| **Spirit level stuck at 0.0°** | Sensor permission denied, or the device has no orientation sensor | Check browser permissions. The button reads "Start level" when it is not running |
| **Level reads oddly** | Device sitting on an uneven surface | Place the phone's short edge on a known level surface and tap **Calibrate** |
| **Camera button does nothing** | Permission denied, or the browser requires HTTPS for camera access | Grant permission. Camera access needs a secure context (HTTPS or localhost) |
| **Weather will not load** | Location denied, offline, or the Open-Meteo request failed | Grant location permission and check connectivity. A cached reading is used when offline |
| **"Outside tolerance" on the gauge** | The target height needs a joint outside 8–13 mm | Change the target height, or accept a different joint and adjust the course count |
| **Nothing happens when clicking a nav tab** | A JavaScript error stopped `app.js` | Open DevTools → Console and read the error. Check for a duplicate global name across the JS files |
| **Changes are not showing up** | The service worker is serving the cached copy | Bump `CACHE_NAME` in `sw.js`, or unregister the worker in DevTools → Application → Service Workers |

---

## Known limitations

- **Estimates only.** Figures use standard rules of thumb, not a full take-off. They exclude openings' specific lintel/arch requirements, cuts and wastage, and site-specific labour constraints.
- **The arch calculator is not yet exposed** in the UI — it is available through the API only.
- **Photos are stored uncompressed** as data URLs, so heavy photo use will hit the browser's storage quota.
- **Single device.** There is no sync. Moving data between devices means exporting and importing a backup file.
- **Weather depends on a third party** (Open-Meteo). It is cached for offline use but is not guaranteed to be available.
- **The app is not a compliance tool.** It does not check building regulations, structural adequacy, mortar strength requirements or frost protection standards.

---

## Privacy

- **Everything stays on your device.** Jobs, photos and daywork live in IndexedDB in your browser.
- **No accounts, no analytics, no tracking, no cookies.**
- **No server.** There is nowhere for your data to be sent.
- **The only outbound request** is to `api.open-meteo.com` when you explicitly tap "Refresh local weather". Your latitude and longitude are included in that request, as the service requires. The app does not store your coordinates.
- **No third-party scripts, fonts or CDNs.** Every byte is served from your own domain.
- **Camera and motion data never leave the device.** Frames are processed in a `<canvas>` and stored locally.

---

## Roadmap

Ideas, in rough priority order:

- [ ] **Arch calculator tab** — expose `calculateArch()` in the UI
- [ ] **Bond reference** — stretcher, Flemish and English bond diagrams (the CSS for this already exists)
- [ ] **Material checklist** — tick off deliveries against a job (the CSS for this also exists)
- [ ] **Job photos linked to a job** — the `jobId` index is already in the schema
- [ ] **Quote PDF export** — generate a branded PDF rather than relying on the browser print dialogue
- [ ] **Metric/imperial toggle**
- [ ] **Cloud sync** — optional, opt-in backup to a server

---

## License

Released under the **MIT License**.

```
MIT License

Copyright (c) 2026 BrickMate UK

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Brickwork dimensions and rates follow common UK construction practice. Always check current manufacturer data and local requirements before ordering materials.
