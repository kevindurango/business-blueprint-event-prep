---
brand: business-blueprint
type: project
status: draft
owner: Kevin
updated: 2026-12-02
---

# Event Prep: personal event-preparation tracker

Import the members calendar PDF and every event gets a preparation checklist, with deadlines counted back from the event date. You work through it in a web app hosted on Vercel, and a daily digest is posted to your Flock channel. n8n is the backend.

```
Calendar PDF ──▶ Vercel app ──(Claude reads the PDF; you review)──▶ n8n ──daily digest──▶ Flock channel
```

## Importing the calendar
**Import tab → drop the PDF.** Claude reads the grid and its colour legend (1–3 minutes, a few cents per calendar). You then review every event before anything is added:
- Tick or untick whole event types. **Workshop Wednesday and Dale Direct start unticked** (no Ontraport setup needed); the app also remembers anything else you untick.
- Rename an event or change its template.
- Re-importing a revised PDF (v2, v3…) is safe:
  - events already in the app are skipped;
  - the same event within 14 days of its old date is treated as **moved**, and its deadlines move with it;
  - events missing from the new PDF are listed so you can archive them.
- Public holidays on the PDF (Easter, Christmas…) are saved. Prep deadlines that land on a holiday or weekend move to the working day before.

`public/calendars/2027-members-calendar.json` is the 2027 calendar (v1, updated 5 Nov 2026), extracted from the PDF's cell colours. On the Import tab, click **Load 2027 calendar** to import it instantly. No Claude cost and no API key needed. It has 75 events and 7 holidays.

## Removing events in bulk
On **Events**, search or pick a type filter, then click **Archive N shown**. Archived events stop their tasks and reminders, and can be restored from the **Archived** tab.

## Templates
| Template | Event types | Window |
|---|---|---|
| Major event | BB Conference (Masterclass + 2 days + Round Table, as one event), Masters, Wealth Building Summit, Adventure Club | T-30 → T+1 (36 tasks) |
| International / travel | Balesin Fast Track and Elite, iGROW, Work Week @ WrkPod | T-90 → T+1 |
| Monthly online | Deep Dive, AI Monthly, Online Round Table | T-14 → T+1 |
| Weekly online | Workshop Wednesday, Dale Direct, Marketing Monday, AI Friday | T-7 → T+1 |
| A-Team | (add by hand with + New event) | T-7 → Event Day |

Tasks and timings are in `n8n/src/common.js`. The event-type → template mapping is `CATEGORY` in `public/index.html`.

## Setup

### 1. n8n
1. Import `n8n/n8n-event-prep.json`.
2. **Web app API** node: create a *Header Auth* credential with name `x-api-key` and a long random value.
3. **Post to Flock channel** node: paste your channel's Incoming Webhook URL (Flock → channel → Apps → Incoming Webhooks).
4. Set `APP_URL` in the CONFIG block of every Code node to your Vercel URL. The CONFIG block is the same in all three Code nodes.
5. Check Workflow settings → Timezone, then **activate**.

### 2. Vercel
1. Import this repo in Vercel and keep the defaults: Root Directory **blank** (`./`) and Framework **Other**. There is no build step.
2. Add these environment variables (see `.env.example`):
   - `APP_PASSWORD`: your sign-in password
   - `N8N_API_URL`: the production URL of the **Web app API** webhook
   - `N8N_API_KEY`: the same value as the n8n Header Auth credential
   - `ANTHROPIC_API_KEY`: from console.anthropic.com; only needed for reading PDFs
3. Deploy, open the URL, sign in, and go to **Import**.

### 3. Optional: the `/event` slash command in Flock
Create a Flock app (dev.flock.com). Set its Event Listener URL to the production URL of **Flock /event command**, and add the slash command `event`.

## Changing templates
Edit `n8n/src/*.js`, run `python3 n8n/src/build.py`, then paste the changed Code into the n8n nodes. Don't re-import the workflow over the live one: checklists are stored in its static data and would be lost.

## Local testing
```
npm install && npm i --no-save luxon
FAKE_CLAUDE=1 node dev-harness.mjs
```
Then open http://localhost:5678 (password `test-pass`). This runs the real n8n code and the Vercel functions. `FAKE_CLAUDE=1` makes PDF reading return the 2027 JSON instead of calling Claude.

## Security
- The n8n key, Anthropic key and password live only in Vercel and n8n environment settings. The browser never sees them.
- Sign-in uses a signed, HttpOnly cookie that lasts 30 days. Failed attempts are slowed down. Every API route checks the cookie.
- The PDF goes to Anthropic's API to be read. Nothing is saved until you confirm the import.
- The Flock slash command doesn't verify Flock's request signature. Leave it unconfigured if you don't use it.

## Known limits
- Claude's reading of a colour grid can contain mistakes. That's why the review screen exists, so check it before importing.
- The PDF only marks a few holidays. Others, such as 1 Jan, Australia Day and Anzac Day, aren't skipped unless they're on it.
- Data lives in n8n workflow static data. That's fine for one user, but export the workflow occasionally as a backup.
- The 2027 PDF shows one Workshop Wednesday on Thursday 2 Dec; it was imported as shown.
