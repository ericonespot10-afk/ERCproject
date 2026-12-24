# ERC Training Program Attendance Kiosk

An offline-capable PWA for an 11" landscape tablet that replaces paper time cards for
Employment Resource Center training programs. **No backend and no accounts:** all data is
stored on the tablet in `localStorage`, and every read is validated.

## Use

- **Kiosk (default screen):** attendees enter their 4-digit PIN. The **SIGN IN** or **SIGN OUT**
  button appears as soon as the 4th digit is tapped. Repeating an action within 2 minutes shows
  "Already signed in/out just now" instead. A soft chime plays (Web Audio, works offline, can be
  muted). Each sign-in records the attendee's *current program*, so a later program change never
  rewrites history. The public screen has no report, print or CSV buttons.
- **Admin:** tap **Admin** (bottom-right) and enter the Admin PIN (default **`1234`**, so change it
  in Settings). The admin view locks itself after 10 minutes without use. It has three tabs:
  1. **Today & Daily Report:** a Currently On-Site headcount, **Send Daily Report** (downloads the CSV
     and opens an email addressed to the saved recipient), Print Daily Sheet, Download Daily CSV,
     **Sign Out All Remaining** (tagged `Auto Sign-Out`; editing the time removes the tag), and
     manual entries.
  2. **Attendees:** instant search, **+ Add Attendee** (blocks duplicate PINs), and a one-tap
     *Update Program* dropdown on each row. Records stay active permanently; archive is only for
     duplicates or mistakes.
  3. **Period Reports & Settings:** Last 2 Weeks / This Quarter / This Year / Custom, with
     **Send Period Report**, Print and CSV. Settings: report recipient email, color scheme
     (ERC Emerald, Nation Sky & Gold, Warm Earth, Midnight Dark), kiosk background photo, the
     participant label (Attendee / Participant / Student / custom, applied everywhere including
     CSV and print), sound chime, Admin PIN, JSON backup and restore, *Clear Old Logs* (type WIPE,
     attendees and PINs are kept), and programs.

Background photos are resized to at most 1600px wide and saved as JPEG at 0.75 quality before
they are stored, in their own `localStorage` key. Printed sheets ignore themes and backgrounds and
are always black on white.

> Data lives only on this device. Download a Full JSON Backup regularly; the dashboard reminds
> you after 60 days.

## Timezone

All times use `America/Edmonton` through the browser's built-in timezone data, so the tablet's
own timezone setting doesn't matter. Keep the tablet's OS/browser updated so its timezone rules
stay current. (IANA tzdata 2026e has Alberta on year-round UTC−6 from November 2026.)

## Develop / deploy

```bash
npm install
npm run dev      # http://localhost:3000 (service worker disabled in dev)
npm run build && npm start   # production; test offline here
```

Deploy to Vercel with zero config. Open the site once on the tablet while online, then
**Add to Home Screen** / **Install app**. After that it runs fully offline.

## Layout

- `src/lib/store.ts`: localStorage store, validation, all data actions, backup/restore
- `src/lib/time.ts`: Edmonton date/time helpers · `src/lib/reports.ts`: rows, summaries, CSV
- `src/components/Kiosk.tsx`, `PinPad.tsx`, `admin/*`: UI · `PrintArea.tsx`: Letter print layout
- `public/sw.js`, `public/manifest.json`, `public/icon.svg`, `src/app/icons/[file]`: PWA
