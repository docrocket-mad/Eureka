# Bug Reporter — Setup Guide

Drop-in voice-to-ticket reporter for any Artificer-built Express app.
Posts user reports to Artificer's `/api/webhook/bug-report`, where
they land as tickets routed to the right project.

This README lives next to the lib. **Copy it whenever you copy the
lib into a new project** — the same three gotchas have bitten every
setup so far, and the fixes are not obvious from the code alone.

---

## The 30-second version

1. **On Artificer's Railway service** — the canonical webhook
   secret is `LABOS_WEBHOOK_KEY` (or `WEBHOOK_SECRET` as fallback).
   Whatever value is there is the source of truth.

2. **On the consuming app's Railway service** — set `WEBHOOK_SECRET`
   to *that exact same value*. Naming it anything else (especially
   `ARTIFICER_API_KEY`) does not work — see the auth gotcha below.

3. **Register the app's `source` string in Artificer** — without it,
   tickets land unassigned. Add an entry to
   `services/webhookSourceResolver.js` mapping `your-source` →
   `'Your Project Name'`, OR set `projects.bridge_key = 'your-source'`
   on the project row.

4. **Mount the middleware** in your app's `server.js` (see Wiring below).

5. **Add the script tag** to each HTML page that should show the button
   (see Wiring below).

If reports get 401s, you missed step 1/2. If reports land but are
unassigned, you missed step 3.

---

## The three gotchas, in detail

### Gotcha #1 — `ARTIFICER_API_KEY` is **not** the same as the webhook secret

The project sync endpoint at
`POST https://artificer.systems/api/projects/sync` uses
`Authorization: Bearer $ARTIFICER_API_KEY` for auth. That convention
does **not** apply to `/api/webhook/bug-report`.

The webhook validator (`c:/Projects/rocket systems/server.js` around
line 573) only checks `req.headers['x-api-key']` against
`process.env.LABOS_WEBHOOK_KEY || process.env.WEBHOOK_SECRET`.

Even though it'd be cleaner to use one key for both purposes, today
they are **two separate secrets on Artificer's side**. The lib's
`webhookKey` config is sent as the `X-API-Key` header and must match
the webhook secret, not the sync API key.

**Symptom:** Railway logs show `[BugReporter] Webhook returned 401: {"error":"Unauthorized"}`.

**Fix:** On the consuming app's Railway env, set:

```
WEBHOOK_SECRET=<same-value-as-LABOS_WEBHOOK_KEY-on-Artificer>
```

The lib's fallback chain is `WEBHOOK_SECRET → ARTIFICER_WEBHOOK_KEY →
ARTIFICER_API_KEY`, so naming the env var `WEBHOOK_SECRET` is the
clearest signal of intent.

### Gotcha #2 — `project_id` in the payload is ignored

The lib sends `project_id` in the webhook body if `ARTIFICER_PROJECT_ID`
is set, but Artificer's `/api/webhook/bug-report` handler does not
read it. Routing happens entirely via the `source` string.

**Symptom:** Tickets file successfully but land against the wrong
project, or with no project.

**Fix:** Register the source string. Three-layer fallback (see
`services/webhookSourceResolver.js`):

1. `clients.webhook_source = 'your-source'` (row on `clients` table)
2. `projects.bridge_key = 'your-source'` (row on `projects` table)
3. Hardcoded `KNOWN_SOURCES` map in `webhookSourceResolver.js`

For new projects, the simplest path is **option 3**: add a line to
the hardcoded map in the Artificer repo:

```js
const KNOWN_SOURCES = {
  'lab-os':     'LAB-OS Development',
  'piano-os':   'Piano-OS Essentials',
  'site-os':    'Site-OS',
  'your-app':   'Your Project Name',  // ← add this
};
```

Setting `ARTIFICER_PROJECT_ID` on the consuming app does no harm
(the field is sent but ignored), so leaving it set is fine.

### Gotcha #3 — Same `WEBHOOK_SECRET` name lives on both sides

It is easy to set `WEBHOOK_SECRET` on the consuming app's Railway
and assume that propagated to Artificer. It does not — Railway env
vars are per-service. Both services need the same value, set
independently.

**Symptom:** 401s even after you "set" the secret — but you only set
it on one side.

**Fix:** Check both services. On Artificer, the var is
`LABOS_WEBHOOK_KEY` (preferred) or `WEBHOOK_SECRET`. On the
consuming app, the var is `WEBHOOK_SECRET` (or any name read by the
lib's fallback chain). Their **values** must match.

---

## Wiring — consuming app

### `server.js`

```js
app.use(require('./lib/bug-reporter')({
  source: 'your-app',                                    // matches webhookSourceResolver entry
  projectId: process.env.ARTIFICER_PROJECT_ID || null,   // optional, harmless if Artificer ignores it
  webhookUrl: 'https://artificer.systems/api/webhook/bug-report',
  webhookKey:
       process.env.WEBHOOK_SECRET
    || process.env.ARTIFICER_WEBHOOK_KEY
    || process.env.ARTIFICER_API_KEY
    || '',
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',
}));
```

Mounting it `app.use(...)` registers:

- `POST /api/voice-bug-report` — receives transcripts from the client
  widget, optionally parses with Claude, submits to Artificer's webhook.
- `GET  /js/ai-bug-reporter.js`  — serves the client-side widget script.

The middleware logs its config at startup:

```
[BugReporter:your-app] Config: webhookKey=SET, anthropicKey=SET, projectId=12
```

If you see `webhookKey=MISSING`, none of the fallback env vars
resolved. If `anthropicKey=MISSING`, Claude parsing is skipped and
every report files as a single raw-transcript ticket (still works —
the safety net).

### Each HTML page that should show the button

```html
<script src="/js/ai-bug-reporter.js"
        data-source="your-app"
        data-mode="staff"
        data-accent-color="#d4840a"></script>
```

Data attributes:

| Attribute            | Default              | Notes                                                         |
| -------------------- | -------------------- | ------------------------------------------------------------- |
| `data-source`        | `'unknown'`          | Must match `source` in `server.js` and `webhookSourceResolver`. |
| `data-mode`          | `'staff'`            | `'staff'` = pinned widget with mic + multi-bug parse. `'client'` = simple modal, single ticket, no mic. |
| `data-accent-color`  | `'#d4840a'`          | Floating button + accent colour.                              |
| `data-api-url`       | `'/api/voice-bug-report'` | Override only if you mounted the middleware at a non-default path. |
| `data-fallback-url`  | Artificer's endpoint | Retried if the local endpoint returns 500.                    |
| `data-hide-button`   | `'false'`            | `'true'` to hide the floating button; open with `window.openBugReporter()` from your own UI. |
| `data-pin`           | `'false'`            | `'true'` adds **Point at it** (see below).                    |
| `data-screenshot`    | `'false'`            | `'true'` adds a screenshot (see below).                       |
| `data-screenshot-max`| `1572864`            | Largest screenshot in bytes after downscaling (1.5 MB).       |

---

## Point at it and screenshots (optional) [ticket-1848]

Both are opt-in per page and work in `staff` and `client` mode.

**Point at it** (`data-pin="true"`): a button in the report. Tapping it hides the
report, shows a thin bar ("Tap the thing you mean" + Cancel) and outlines whatever
is under the pointer or finger. One tap picks it (the tap never reaches the page:
nothing is pressed, followed or focused); Escape or Cancel leaves. "Look around" on the bar lets the page work as usual (swipe to another screen, open a menu) until "Point" is tapped. The report then
shows a "Pinned: ..." chip with a remove x. The ticket gets a **Pinned element**
block: a short CSS path (max 200 chars), tag, role, its label (aria-label, field
label, placeholder, the words shown on it, alt or title, max 80 chars; never a
field's typed value), where it was on screen, and the part of the page it sits in:

- `window.bugReporterRegion = (el) => 'Settings'` if your app wants to name it, else
- the nearest ancestor with `data-bug-region="..."`, else
- the nearest labelled `section`/`nav`/`aside`/`main`/`form`/`dialog` or
  `role="dialog|region|navigation|..."` with an `aria-label`.

While picking (and while capturing a screen) the panel/modal keeps its `open` class
and only gets `abr-away` (hidden), so code watching "is a report open?" sees no change.

**Screenshot** (`data-screenshot="true"`): "Add a screenshot" opens the picture
picker (on a phone: take a phone screenshot, then pick it); a picture pasted into the
report is taken too. Where `navigator.mediaDevices.getDisplayMedia` exists (desktop),
"Capture this screen" grabs one frame and stops the capture at once; if an element
is pinned and the capture is plainly this tab, the pin is drawn on it. Every picture
is downscaled in the browser (1600 px on the long side, JPEG 0.8) and refused with a
friendly message if still over `data-screenshot-max`. A thumbnail with a remove x shows.

Server side, the request carries `element: { selector, tag, role, label, rect: { x, y, w, h }, region }`
and `screenshot: { name, type, data }` (base64). The lib keeps only those element
keys (capped), checks the screenshot by its first bytes (JPEG, PNG or WebP only)
and size (`maxScreenshotBytes`, default 1.5 MB; a bad one gets a 400 and nothing is
filed), and sends it to the webhook as `attachments: [{ name, type, data }]`, which
Artificer's `/api/webhook/bug-report` stores on the ticket (`ticket_attachments`).
Only a line like `**Screenshot:** attached (screenshot-....jpg, 240 KB)` goes in the
ticket text. A report Claude splits into several tickets attaches it to each.

Server options for this: `maxScreenshotBytes` and `bodyLimit` (the route's own JSON
limit, default `'3mb'`). **If your app parses JSON app-wide before mounting the lib
(e.g. `app.use(express.json())` at 100kb), skip that parser for
`/api/voice-bug-report`**, or screenshots get a 413. `cleanElement` and
`cleanScreenshot` are exported on the lib for an app's own wrapper.

The client now retries `data-fallback-url` only on a 5xx (as documented above), and
shows the server's own `error` text for a refusal (a bad screenshot, too many reports).

---

## Mode reference

### `staff` (admin + PM portals)

- Pinned widget bottom-right; the page stays interactive while it's open.
- Mic + textarea side by side. Web Speech API transcribes live into the textarea.
- Mic stays on across same-SPA navigation. Transcript is persisted to
  `localStorage` keyed by source, so cross-SPA reloads don't lose work
  (the mic itself can't survive a real page reload — user re-clicks
  the mic on the new page to keep talking).
- **Done** button — submits to `/api/voice-bug-report` → Claude splits
  into N bugs → each bug filed as a separate ticket against the
  resolved project.
- If Claude returns junk JSON, the server falls back to filing a
  single raw-transcript ticket so user input is never silently lost.

### `client` (customer-facing portal)

- Floating button → simple modal.
- Short summary (optional) + description (required) + Send.
- Backend recognises `mode: 'client'` and skips the Claude split —
  one ticket per submission, posted straight to the webhook.
- No mic, no transcript persistence, no multi-bug parsing.

---

## Diagnostic table

| What you see                                             | Likely cause                                                                 | Fix                                                                                |
| -------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Startup log: `webhookKey=MISSING`                        | None of the fallback env vars set.                                           | Set `WEBHOOK_SECRET` on Railway.                                                   |
| `[BugReporter] Webhook returned 401`                     | Wrong value — your `WEBHOOK_SECRET` ≠ Artificer's `LABOS_WEBHOOK_KEY`.       | Read Artificer Railway env, copy `LABOS_WEBHOOK_KEY` value into consuming app's `WEBHOOK_SECRET`. |
| 401 even after matching values                           | Header scheme drift on Artificer side.                                       | Read `c:/Projects/rocket systems/server.js` `/api/webhook/bug-report` handler — confirm it still reads `x-api-key`. |
| Reports file but land unassigned                         | `source` string not registered on Artificer.                                 | Add to `KNOWN_SOURCES` in `services/webhookSourceResolver.js` (gotcha #2).         |
| Reports file with weird title/body                       | Claude prompt drift / Anthropic returned non-JSON.                           | The server-side safety net catches this — a raw-transcript ticket is filed instead. Check ticket body for "Claude parse skipped." |
| Client widget never appears                              | Script tag missing `data-source` attribute, or script not loaded.            | View source on the page; confirm the `<script src="/js/ai-bug-reporter.js" ...>` tag is present and the file resolves. |
| Mic doesn't work                                         | Browser doesn't support Web Speech API (Firefox desktop).                    | The widget hides the mic button automatically and falls back to typing. No action needed unless you want a polyfill. |

---

## Local dev

You don't need a real Artificer webhook to develop against. The
middleware logs a warning at startup if `webhookKey` is missing and
returns a friendly error from the endpoint instead of crashing.

If you want submissions to actually post during local testing, point
your `WEBHOOK_SECRET` at Artificer's value and submissions will land
in the real Artificer DB. Use a `[dev]` prefix in your source string
to keep them separable.

---

## Updating the lib across projects

The lib lives in `lib/bug-reporter/` in each consuming project. When
fixing a bug or adding a feature, update **the Artificer copy first**
(`c:/Projects/rocket systems/lib/bug-reporter/`), then copy the
updated `index.js` + `client.js` + `README.md` into each consumer.

There is no shared package — each project has its own copy. This is
intentional (no npm churn for trivial UI tweaks) but it means
divergence is possible. A periodic diff between copies is worth doing.
