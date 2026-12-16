# Jacob Lifts Heavy Things

Jacobliftsheavythings is an installable workout tracker for chest-priority strength training. It comes with an editable three-day program and keeps your previous sets and exercise notes handy while you train.

## Run locally

From the repository root, run the following with Node.js and npm installed.

```sh
npm start
```

Open [localhost:5173](http://localhost:5173). The app serves plain HTML, CSS, and JavaScript with no build step. The start command fetches the static server through npm if needed. For local use, your logbook is stored in the current browser.

## Log a workout

1. Open **Workouts**, select a day, and choose **Start workout**.
2. Open an exercise and enter your weight in pounds, reps, and any notes. Entries save as you type. When available, your previous sets and note appear alongside the current log. Tap **Start rest** to run the exercise’s timer.
3. Return to the workout and tap **Finish** to advance the program. Open **History** and select a date to review its sessions.

On **Home**, the body map highlights the program’s primary and secondary muscles, and weekly volume compares logged sets with planned sets. Use **View details** to see overall or per-exercise progress, and **View & log** under **Body weight** to record a weigh-in. Change workout days, exercises, and targets under **Settings → Edit program**.

## Install and use offline

Open the app online once so it can cache its files. On iPhone or iPad, open Safari’s Share menu and choose **Add to Home Screen**. On Android, use the browser’s install option. You can reopen the cached app and keep logging offline. With cloud sync configured, the app retries sync when the browser reconnects.

## Deploy with a shared logbook

**Anyone who can reach the deployment can read and edit the shared logbook.** Keep private workout and body-weight data out of public deployments.

1. Import the repository into Vercel. [Vercel Git deployment guide](https://vercel.com/docs/git)
2. Copy your Neon Postgres connection string. [Neon connection guide](https://neon.com/docs/connect/connect-from-any-app)
3. Set `DATABASE_URL` for the intended Vercel environment and deploy. [Vercel environment variables](https://vercel.com/docs/environment-variables)

The [state endpoint](api/state.js) creates the table on first use and stores one shared logbook per database. On a browser’s first successful sync to an empty database, the app starts a fresh logbook and clears that browser’s existing workout history and weigh-ins for the deployment.

## Development

```sh
npm test
```

Tests cover workout calculations, logbook sync, and API state validation. When changing app files cached by the service worker, bump the cache version in [sw.js](sw.js) and update its asset list for any added or removed files. Close all app tabs and installed windows to let the new worker take over.

## License

The project is marked `UNLICENSED` in [package.json](package.json).
