# Chest Priority Log

A single-page workout logging app for chest-priority training — body-map view, weekly volume tracker, per-exercise set logging, and a rest timer. It is an installable, offline-capable PWA with a shared Neon Postgres logbook when deployed on Vercel.

## Run it locally

No build step is required. `npm start` serves the UI only; use Vercel preview/development when testing the database API.

```bash
npm install
npm start     # serves index.html at http://localhost:5173
```

The browser loads native JavaScript modules over HTTP. You can also serve the UI without npm:

```bash
python3 -m http.server 5173
```

The HTML shell lives in `index.html` and the stylesheet in `styles.css`. The modules in `frontend/` own the workout, history, progress, and program editor views, along with calculations and logbook persistence. Run `npm test` for the calculation, sync, and API validation checks.

During local development, use your browser's service worker bypass or unregister the local worker to load changes on every refresh.

## Deploy to Vercel + Neon

The app is static except for `api/state.js`, a Vercel Function that stores one shared state record in Neon Postgres.

1. Push this folder to a GitHub repository.
2. In Vercel, import the repository and add a Neon Postgres integration from **Storage**. Vercel adds `DATABASE_URL` to the project environment.
3. Deploy with the default settings. Vercel serves the root `index.html` and deploys `api/state.js` automatically.
4. Optionally run [db/schema.sql](db/schema.sql) in Neon before the first deploy; the API also creates this tiny table on first use.

The first successful connection to an empty database starts a fresh shared logbook. Existing browser history is deliberately not imported.

## Install and offline use

After the first online visit, the app shell is cached for offline gym use. Use your browser's installation controls:

- iPhone/iPad: open the app in Safari, tap **Share**, then **Add to Home Screen**.
- Android: use the browser menu's **Install** or **Add to Home screen** action.

Test the deployed app on both platforms: install it, save a workout, reopen it, then enable airplane mode and reopen it again. Local storage caches edits made offline and sends them to the shared logbook after reconnection.

When releasing a change to the HTML, stylesheet, modules, manifest, or icons, bump the cache version in `sw.js` and update its precache list for any added or removed assets. The new version activates after all windows using the previous worker close.

## Notes

- The deployed logbook is public read/write: anyone with the app URL can view or change it. Do not store private data there.
- `localStorage` is an offline cache, not the source of truth after deployment.
- The first load needs an internet connection. Google Fonts may fall back to system fonts while offline.
- The frontend uses plain HTML, CSS, and JavaScript modules with no build tooling or framework.
