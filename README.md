# Osho Gym Guide

An offline Progressive Web App that coaches a daily 4:00–5:15 PM gym + swim routine, protein shake reminders, a simple Indian diet plan and a gentle one-year full-body and swimming plan for a sedentary beginner at Osho Gymnasium (Basho Spa), Pune. It only uses the equipment there: Power Plate, TRUE MP Series multi-gym and cable column, Spirit treadmill, AFTON recumbent bike, elliptical, hex dumbbells and the pool.

Live app: https://rishik4123.github.io/osho-gym-guide/

## What it does

- **Guided sessions.** Two alternating gym workouts (A and B) plus a weekly swim. Each session runs step by step: warm-up, mobility, strength, Power Plate holds, core, cardio, cool-down.
- **Multi-set logging.** Reps, weight (lb on the TRUE stack, kg for dumbbells) and how each set felt (Easy, Good, Hard).
- **Coaching per machine.** Double progression: hit the top of the rep range on every set and the app suggests the next plate (10 lb); fall short twice and it suggests dropping back.
- **Plan that adapts.** A plan week finishes after 3 sessions (at least 2 in the gym). Average session effort 6 or less moves you up a week, 7 to 8 repeats it, above 8 or pain flagged twice steps back. A break of more than 10 days eases you back a week.
- **Timers that work on a phone.** Timestamp-based work and rest timers keep correct time when the screen locks, with beeps, a screen flash (iPhone has no vibration API), vibration on Android, and the screen kept awake during a session.
- **Safety first.** A health check (PAR-Q style) and Power Plate check on first launch, stop signs on every screen, pain flags, and floor swaps for every Power Plate exercise.
- **Progress.** Sessions per week, effort trend, strength table (first, latest, best), weekly streak and full history.
- **Your data stays on the phone.** Backup and restore (JSON), CSV export for spreadsheets, and a reminder to back up every few weeks.
- **Form videos.** A **Watch form** button on chest press, lat pulldown, seated row, goblet squat, both Power Plate moves and the swim opens a short silent looping clip, with a Common mistakes list under the steps. The weight to use today is shown in a large banner.
- **Offline and installable.** Service worker caches everything; a banner offers new versions when they are published.

## Install on your phone

1. Open the live link above in **Safari** (iPhone) or **Chrome** (Android).
2. iPhone: tap **Share → Add to Home Screen**. Android: tap **⋮ → Install app**.
3. Open it once while online. After that it works with no connection.

## Enable GitHub Pages

Repository **Settings → Pages → Build and deployment → Deploy from a branch**, branch `main`, folder `/ (root)`.

## Project layout

| Path | Purpose |
| --- | --- |
| `index.html` | App shell, tab bar, dialogs |
| `css/styles.css` | Dark and light themes, layout, components |
| `js/data.js` | Exercise library, weekly parameters, workouts A/B, swim plan, safety text |
| `js/app.js` | State, progression, timers, sessions, rendering, backup |
| `sw.js` | Offline cache and update flow |
| `manifest.json` | Install metadata |
| `videos/` | Form clips: 640 px wide, silent H.264, about 1 MB in total, all cached for offline use |
| `icons/` | App icons (192, 512, maskable 512, Apple touch 180) |

## Releasing a change

1. Edit the files.
2. Bump `VERSION` in `sw.js` and `APP_VERSION` in `js/app.js` to the same value.
3. New form video? Keep it short and small (`ffmpeg -i in.mp4 -an -vf scale=640:-2 -crf 30 -movflags +faststart out.mp4`), set `video` on the exercise in `js/data.js`, and add it to `ASSETS` in `sw.js`.
4. Push to `main`. Open phones will show **A new version is ready → Update**.

## Disclaimer

This app gives general fitness guidance and is not medical advice. Check with a doctor before starting a new exercise programme, especially if any health-check question applies to you.
