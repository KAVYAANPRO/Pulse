# PULSE — 3-Minute Demo Video Script (2:55 max)

**Before recording**: Open the deployed HTTPS URL in an **Incognito** window. Switch to **Fictional Demo Workspace** in Settings if you want pre-seeded synthetic records, or start in **Clean Personal Workspace** with fictional test entries.

- **0:00 – 0:18 | Problem & Intro**
  - Show Home screen. Introduce PULSE ("Move. Understand. Thrive.") — a local-first, zero-login activity journal built for students to track movement and post-activity energy without calorie/weight pressure.
- **0:18 – 0:45 | Dashboard & Rolling 7-Day Window**
  - Point out the rolling 7-day date range, weekly progress ring, distinct active days, activity-type bar chart (and toggle to accessible data table), and the two reactive alerts (inactivity + remaining minutes).
- **0:45 – 1:45 | Mandatory F1–F6 Live Walkthrough**
  - Click **Log activity**: demonstrate inline validation by submitting `0` minutes, then submit a valid fictional entry (e.g., 30 min Walking, Energy 4).
  - **Reload the browser tab**: show the entry and updated totals persist in IndexedDB.
  - Go to **History**: search by note, filter by activity type/date range, clear filters, then **Edit** and **Delete** an entry and show the dashboard updating immediately.
  - Update the **Weekly Goal** and show the remaining-minutes alert update live.
- **1:45 – 2:15 | Simulated Workout Timer & Energy Insights**
  - Open **Exercise**, select Running, click **Start simulated route demo** (`SIMULATION` badge, zero permissions). Pause, resume, finish, rate energy, and save once.
  - Open **Insights** to show **Energy Lens** (`>= 3` sample threshold), **28-day neutral calendar**, and **Goal Preview**.
- **2:15 – 2:40 | Architecture & Solved Edge Case**
  - Briefly explain the pure-domain architecture (`src/domain/` -> `src/data/` -> `src/features/`) and one solved edge case: **rolling 7-day calendar arithmetic & distinct active days** (multiple sessions on the same day count as 1 active day, and DST/midnight boundaries use calendar dates rather than fixed 24-hour milliseconds).
- **2:40 – 2:55 | Limitations & Next Step**
  - Note that browser apps cannot guarantee background GPS or universal step counting (hence timer-first + optional foreground GPS Lab), and future native builds could add opt-in Health Connect/HealthKit with explicit consent.
