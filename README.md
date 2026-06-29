# Login Test Runner — Web UI for the Playwright Automation Project

This adds a browser-based UI on top of the existing Playwright + Page Object
Model login automation project. You enter an email and password, click
Submit, and the existing `AutomationExercise.spec.ts` test runs against
`automationexercise.com` using those exact credentials. The page then shows
the result (pass/fail, execution time, error message) in a left panel and
plays back the video Playwright recorded for that run in a wider right
panel.

## What changed vs. the original project

| File | Change |
|---|---|
| `pages/HomePage.ts`, `pages/LoginPage.ts`, `pages/Logout.ts` | **Untouched.** No Page Object Model changes were needed — `LoginPage.fillLoginCredentials(email, password)` already accepted both as parameters. |
| `testData/TestData.csv` | **Untouched file**, but no longer used as the password source for UI-triggered runs. Still used as-is for the original CSV-driven loop when running `npm test` from the terminal. |
| `utils/constants.ts`, `utils/logger.ts` | **Untouched.** |
| `tests/AutomationExercise.spec.ts` | **Small, additive change.** Reads optional `UI_EMAIL` and `UI_PASSWORD` environment variables. If **both** are set (the UI always sets both now), the test runs once with those exact values — the CSV password column is not read at all in this path. If either is unset, the test behaves exactly as before and loops over every row in the CSV. |
| `playwright.config.ts` | **Small, additive change.** Added a `json` reporter (alongside the existing `html` one) so the backend can read pass/fail/duration/errors programmatically. |
| `package.json` | Added `express` as a dependency and a `start` script. |
| `server/` | Express backend that runs the test and serves results. Updated to accept and validate `password` alongside `email`, and pass both through as `UI_EMAIL`/`UI_PASSWORD`. |
| `html/` | The frontend: `index.html`, `styles.css`, `app.js`. Updated to add a Password field and a two-panel layout (form/result on the left, video on the right). |

## Folder structure

```
Task_4_CSV/
├── html/                     # Frontend
│   ├── index.html             # two-panel layout: left = form/result, right = video
│   ├── styles.css
│   └── app.js
├── server/                   # Backend
│   └── server.js              # accepts { email, password }, runs the test, returns result + video
├── pages/                    # Page Object Model (unchanged)
│   ├── HomePage.ts
│   ├── LoginPage.ts
│   └── Logout.ts
├── testData/
│   └── TestData.csv          # unchanged file; no longer used for UI-triggered password
├── tests/
│   └── AutomationExercise.spec.ts   # small additive change, see above
├── utils/
│   ├── constants.ts           # unchanged
│   └── logger.ts              # unchanged
├── playwright.config.ts       # additive change: JSON reporter added
├── package.json                # express + start script added
└── README.md
```

`test-results/` and `playwright-report/` are generated automatically the
first time you run a test (via the UI or `npm test`) and are already in
`.gitignore`.

## How it works, end to end

1. You open the page served at `http://localhost:3000` (the Express server
   serves the `html/` folder as static files). The left panel has the form
   and result; the right panel has the video.
2. You type an email and password and click **Submit**.
3. The frontend (`html/app.js`) sends `POST /api/run-test` with
   `{ email, password }`.
4. The backend (`server/server.js`) runs:
   ```
   npx playwright test --project=chromium
   ```
   as a child process, with `UI_EMAIL` and `UI_PASSWORD` set to the values
   you typed. **Neither value comes from `testData/TestData.csv` for this
   path** — the CSV password dependency has been removed for UI-triggered runs.
5. The test runs through the **same Page Object Model classes** as before
   (`HomePage`, `LoginPage`, `Logout`) — nothing about how the test drives
   the browser has changed.
6. When the process exits, the backend reads `test-results/results.json`
   (the JSON reporter's output) to get the pass/fail status, duration, and
   any error message, and finds the `.webm` video Playwright recorded for
   that run.
7. The backend responds with `{ status, durationMs, errorMessage, videoUrl }`.
8. The frontend renders the result in the left panel and loads the video
   into the `<video>` player in the right panel.

## Prerequisites

- Node.js 18+ and npm
- Internet access to `automationexercise.com` (the site under test) from
  wherever you run this

## Setup

From the project root (`Task_4_CSV/`):

```bash
# 1. Install dependencies (includes Playwright, Express, csv-parse, etc.)
npm install

# 2. Install the Playwright browser binaries (one-time setup)
npx playwright install chromium
```

## Running the app

```bash
# Start the Express server (serves the UI and runs tests on demand)
npm start
```

Then open your browser to:

```
http://localhost:3000
```

Enter an email and password, then click **Submit**. The first run may take
a few seconds while the browser launches and the login flow plays out.

### Running the original test suite directly (unchanged)

You can still run the full CSV-driven suite from the command line exactly
as before, without the UI:

```bash
npm test
```

This runs with `UI_EMAIL`/`UI_PASSWORD` unset, so it loops over every row in
`testData/TestData.csv` (email and password both from CSV), same as the
original project.

## Configuration notes

- **Port**: the server listens on port `3000` by default. Override with
  `PORT=4000 npm start`.
- **Headless mode**: `playwright.config.ts` already runs `headless: true`,
  unchanged from the original project — this keeps the server-triggered
  runs working on machines without a display.
- **Video recording**: `playwright.config.ts` already had `video: "on"`,
  unchanged — this is what makes a recording available after every run for
  the UI to play back.

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| "Playwright did not produce a results.json report" | Run `npx playwright install chromium` to install the browser binary. |
| Video card never appears | Check the server console output — if the test failed before the browser launched (e.g. missing browser binary), no video is recorded for that run. |
| `EADDRINUSE` on startup | Another process is already using port 3000. Run with `PORT=4000 npm start` or stop the other process. |
| Test always fails immediately on a fresh machine | Most commonly missing browser binaries — run `npx playwright install chromium`. |

## Security note

- The video-serving route (`GET /videos/:relativePath`) resolves the
  requested path against the project's `test-results/` directory and
  rejects any path that would resolve outside it, to prevent directory
  traversal.
- The password you type is sent once over `POST /api/run-test`, held only
  in memory for the duration of that request, and passed to the Playwright
  child process via an environment variable (`UI_PASSWORD`). It is never
  written to disk, logged, or stored anywhere by the server. It does,
  however, travel as plain JSON over HTTP — if you deploy this beyond
  `localhost`, put it behind HTTPS.
