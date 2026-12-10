<div align="center">
  <img src="docs/assets/pulse-banner.svg" alt="PULSE — Move. Understand. Thrive." width="100%" />

  <br />
  <br />

  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=101012" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript Strict" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=101012" alt="Tailwind CSS v4" />
    <img src="https://img.shields.io/badge/IndexedDB-Dexie-FF6500?style=for-the-badge" alt="Dexie IndexedDB" />
    <img src="https://img.shields.io/badge/Tests-Vitest_%2B_Playwright-166534?style=for-the-badge" alt="Vitest + Playwright" />
  </p>

  <h3>A mobile-first, local-first, privacy-first student activity journal built for IAIB 2026 FitStreak.</h3>
  <p>
    <a href="#signature-experiences">Signature Features</a> •
    <a href="#visual-showcase">Visual Showcase</a> •
    <a href="#mandatory-f1f6-coverage">F1–F6 Coverage</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#quick-start">Quick Start</a> •
    <a href="#limitations--privacy">Privacy &amp; Limits</a>
  </p>
</div>

---

## Why PULSE?

Most fitness apps overwhelm students with calorie targets, wearable paywalls, or social leaderboards. **PULSE** focuses on what actually helps students stay consistent:

- **Zero-Account Core**: Works 100% offline in Incognito via IndexedDB (`Dexie`) — no login, server, or sensor permissions required.
- **PULSE Intelligence**: Surfaces *"Discover What Moves You"* energy patterns (1–5 self-reported post-session energy), peak active weekdays, and WHO/CDC age-group references.
- **Cinematic Workout Replay**: Replay outdoor or fictional demo routes with an animated orange marker, following MapTiler map camera, and live interpolated time, distance, and speed.
- **PULSE Wrapped**: Interactive Weekly, Monthly, and Yearly story recaps with animated counters and downloadable `1080×1350` PNG summary cards.
- **Judge Guided Demo (`Try Pulse Demo`)**: One-click autonomous cursor keynote tour on the Landing page that walks judges through the Bento Dashboard, PULSE Intelligence, Activity Logging, Cinematic Replay, and PULSE Wrapped.

---

## Visual Showcase

### Editorial Landing & Autonomous Guided Demo
<img src="docs/screenshots/landing-hero.png" alt="PULSE Editorial Landing Page" width="100%" />

### Bento Dashboard (Charcoal Dark & Warm Paper Light)
<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/dashboard-dark.png" alt="PULSE Dark Bento Dashboard" width="100%" />
      <p align="center"><sub><b>Charcoal Dark Theme</b> — PULSE Intelligence, Rolling Ring &amp; Interactive Chart</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/dashboard-light.png" alt="PULSE Warm Paper Light Dashboard" width="100%" />
      <p align="center"><sub><b>Warm Paper Light Theme</b> — Smooth 320ms transitions, high-contrast WCAG AA tokens</sub></p>
    </td>
  </tr>
</table>

### Cinematic Workout Replay, PULSE Wrapped & Mobile-First Layout
<table>
  <tr>
    <td width="42%">
      <img src="docs/screenshots/cinematic-replay.png" alt="Cinematic Workout Replay" width="100%" />
      <p align="center"><sub><b>Cinematic Workout Replay</b> — Animated marker + live telemetry</sub></p>
    </td>
    <td width="34%">
      <img src="docs/screenshots/pulse-wrapped.png" alt="PULSE Wrapped Story Card" width="100%" />
      <p align="center"><sub><b>PULSE Wrapped</b> — Weekly / Monthly / Yearly + PNG Export</sub></p>
    </td>
    <td width="24%">
      <img src="docs/screenshots/mobile-home.png" alt="PULSE Mobile Layout" width="100%" />
      <p align="center"><sub><b>Mobile (390px)</b> — Bottom nav &amp; safe-area spacing</sub></p>
    </td>
  </tr>
</table>

---

## Signature Experiences

| Feature | What It Does | Key Files |
|---|---|---|
| **PULSE Intelligence** | Surfaces top-energy activity, most active weekday, and 7-day momentum with `AnimatedNumber` counters | [`HomeView.tsx`](src/features/dashboard/HomeView.tsx), [`energy.ts`](src/domain/energy.ts) |
| **Cinematic Workout Replay** | Replays routes with an animated orange marker, following MapTiler camera, `1x/2x/4x` speeds, and timeline scrubber | [`CinematicReplay.tsx`](src/components/CinematicReplay.tsx) |
| **PULSE Wrapped** | Multi-slide Weekly/Monthly/Yearly story recaps + `1080×1350` PNG summary card download | [`PulseWrappedModal.tsx`](src/features/wrapped/PulseWrappedModal.tsx) |
| **Command Palette (`⌘K` / `Ctrl+K`)** | Corner search button & keyboard palette to search exercises, history, and trigger quick actions | [`CommandPalette.tsx`](src/components/CommandPalette.tsx) |
| **Autonomous Judge Tour** | `Try Pulse Demo` launches a self-driving animated cursor tour across all signature features | [`GuidedDemoTour.tsx`](src/components/GuidedDemoTour.tsx) |
| **Voice Coaching & Auto-Pause** | Foreground GPS Lab auto-pauses after 15s stationary & speaks 1 km splits via Web Speech Synthesis | [`voiceCoach.ts`](src/recording/voiceCoach.ts), [`ExerciseView.tsx`](src/features/exercise/ExerciseView.tsx) |
| **PULSE AI Coach (Signed-In)** | Personalized coach grounded in full-year history, WHO/CDC age guidelines, and optional `VITE_GEMINI_API_KEY` | [`aiCoach.ts`](src/domain/aiCoach.ts), [`PulseCoachView.tsx`](src/features/coach/PulseCoachView.tsx) |

---

## Mandatory F1–F6 Coverage

| ID | Requirement | Verification |
|---|---|---|
| **F1** | Manual entry (date, type, minutes, energy 1–5, optional note) with strict inline validation | [`ActivityFormModal.tsx`](src/components/ActivityFormModal.tsx), [`validation.ts`](src/domain/validation.ts) |
| **F2** | Persistent history sorted newest date then creation time first | [`db.ts`](src/data/db.ts), [`repositories.ts`](src/data/repositories.ts) |
| **F3** | Edit & delete with native `<dialog>` confirmation and immediate reactive updates | [`ModalDialog.tsx`](src/components/ModalDialog.tsx), [`HistoryView.tsx`](src/features/activities/HistoryView.tsx) |
| **F4** | Activity type, inclusive from/to date, and note/type search without mutating global totals | [`metrics.ts`](src/domain/metrics.ts), [`HistoryView.tsx`](src/features/activities/HistoryView.tsx) |
| **F5** | Editable weekly goal, rolling `[today - 6, today]` calendar window, distinct active days, ring & chart | [`dates.ts`](src/domain/dates.ts), [`HomeView.tsx`](src/features/dashboard/HomeView.tsx) |
| **F6** | 3+ calendar-day inactivity reminder (distinct from empty onboarding) + remaining minutes alert | [`alerts.ts`](src/domain/alerts.ts) |

---

## Architecture

```mermaid
flowchart LR
  UI["React 19 Views & Components (View Transitions + Bento UI)"] --> Data["Dexie Repositories (pulse_live_v1 | pulse_demo_v1)"]
  UI --> Rec["Recording Engine (Timestamp Machine + Voice + GPS Lab)"]
  Data --> Domain["Pure Domain Layer (Dates, Metrics, Alerts, Energy, RouteMath)"]
  Rec --> Domain
```

- **`src/domain/`**: Pure TypeScript calculations (`dates.ts`, `metrics.ts`, `alerts.ts`, `energy.ts`, `guidance.ts`, `routeMath.ts`, `aiCoach.ts`, `validation.ts`).
- **`src/data/`**: Separate `pulse_live_v1` and `pulse_demo_v1` IndexedDB namespaces, transactional writes, and validated JSON backup export/import (route coordinates excluded from exports).
- **`src/recording/`**: Wall-clock timestamp state machine (`recording` / `paused` / `interrupted` / `review`), visibility interruption handling, Screen Wake Lock helper, foreground GPS Lab, and Web Speech cues.

---

## Quick Start

```bash
# 1. Install dependencies
npm ci

# 2. Start local dev server
npm run dev
```

### Verification Commands

```bash
npm run typecheck   # Strict TypeScript check
npm run lint        # ESLint
npm run test        # Vitest unit & IndexedDB storage tests (11/11)
npm run build       # Production bundle -> dist/
npm run test:e2e    # Playwright E2E on desktop & mobile Chromium (2/2)
```

### Optional Environment Variables (`.env.local`)

Copy [`.env.example`](.env.example) to `.env.local` (gitignored) to enable optional integrations:
- `VITE_MAPS_API_KEY`: MapTiler key for opt-in street tiles in GPS/Replay views (falls back to local SVG schematics offline).
- `VITE_GEMINI_API_KEY`: Optional Gemini API key for conversational AI Coach (falls back to the built-in local AI engine).
- `VITE_API_URL`: Optional Express + MongoDB backend URL — see [`MONGODB-SETUP.md`](MONGODB-SETUP.md).

---

## Tech Stack & AI Disclosure

- **Frontend**: React 19, TypeScript (strict), Vite 7, Tailwind CSS v4, Recharts, Lucide Icons
- **Storage & Testing**: Dexie (IndexedDB), `date-fns`, Vitest, React Testing Library, `fake-indexeddb`, Playwright
- **AI & Tooling Disclosure**: Engineered in **Google Antigravity** using **Gemini (Hydrogen)** with **Modern Web Guidance** for native `<dialog>`, View Transitions API, accessible forms, and `color-scheme` dark-mode theming.

---

## Limitations & Privacy

- **No Background Tracking**: Browser tabs moved to the background interrupt active timers so hidden gaps are never counted.
- **No Universal Web Pedometer**: Steps are optional manual entries (or labeled `estimated` in synthetic demo data); cycling and swimming never invent step counts.
- **No Medical Advice**: WHO/CDC age-group references and AI Coach responses are general informational tools only.
- **Deployment**: Run `npm run build` and deploy `dist/` to any static HTTPS host (Vercel, Netlify, Cloudflare Pages, GitHub Pages). Verify in an Incognito window before submission.
