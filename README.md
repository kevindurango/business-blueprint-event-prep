---
brand: business-blueprint
type: project
status: draft
owner: Kevin
updated: 2026-12-02
---

# Event Prep: personal event-preparation tracker

Every event on the **Events** Google Calendar automatically gets a preparation checklist with deadlines counted back from the event date. You work through it in a web app hosted on Vercel, and a daily digest is posted to your Flock channel. n8n is the backend.

```
Google Calendar ──hourly──▶ n8n ◀──API──  Vercel app (you)
                             │
                             └─daily digest──▶ Flock channel
```

## Templates (picked from the calendar event title)
| Template | Title keywords | Window |
|---|---|---|
| Major event | conference, masterclass, round table, masters, wealth building, WBS, summit | T-30 → T+1 (36 tasks) |
| International / travel | Balesin, iGROW, WrkPod, work week, Philippines | T-90 → T+1 |
| Monthly online | Deep Dive, AI Monthly, Online Round Table | T-14 → T+1 |
| Weekly online | Workshop Wednesday, Dale Direct, Marketing Monday, AI Friday | T-7 → T+1 |
| A-Team | A-Team | T-7 → Event Day |
| (none) | public holiday, Easter, Xmas | no checklist |

Anything else uses the Major event template. Keywords, tasks and timings are in `n8n/src/common.js`. Prep deadlines that land on a weekend move to the Friday before.

## Setup

### 1. n8n
1. Import `n8n/n8n-event-prep.json`.
2. **Web app API** node: create a *Header Auth* credential with name `x-api-key` and a long random value.
3. **Get calendar events** node: replace `REPLACE_WITH_EVENTS_CALENDAR_ID` (Google Calendar → calendar settings → Integrate calendar → Calendar ID), and pick a Google Calendar OAuth2 credential.
4. **Post to Flock channel** node: paste your channel's Incoming Webhook URL (Flock → channel → Apps → Incoming Webhooks).
5. Set `APP_URL` in the CONFIG block of every Code node to your Vercel URL. The CONFIG block is the same in all four Code nodes.
6. Check Workflow settings → Timezone, then **activate**.

### 2. Vercel
1. Push this repo to GitHub, then import it in Vercel with **Root Directory = `web`** and Framework = Other. There is no build step.
2. Add these environment variables (see `web/.env.example`):
   - `APP_PASSWORD`: your sign-in password
   - `SESSION_SECRET`: a long random string
   - `N8N_API_URL`: the production URL of the **Web app API** webhook
   - `N8N_API_KEY`: the same value as the n8n Header Auth credential
3. Deploy, open the URL and sign in.

### 3. Optional: the `/event` slash command in Flock
Create a Flock app (dev.flock.com). Set its Event Listener URL to the production URL of **Flock /event command**, and add the slash command `event`.

## Changing templates
Edit `n8n/src/*.js`, run `python3 n8n/src/build.py`, then re-import the JSON. Before re-importing, note that checklists are stored in the workflow's static data. Copy the existing workflow first (or update the Code nodes in place) so you don't lose them.

## Local testing
`npm i luxon && node dev-harness.js` → http://localhost:5678 (password `test-pass`). This runs the real n8n code and the Vercel functions against sample events from the 2027 members calendar.

## Security
- The n8n key and password live only in Vercel and n8n environment settings. The browser never sees them.
- Sign-in uses a signed, HttpOnly cookie that lasts 30 days. Failed attempts are slowed down.
- The Flock slash command doesn't verify Flock's request signature. Leave it unconfigured if you don't use it.

## Known limits
- Public holidays (e.g. 1 Jan) aren't skipped; only weekends are.
- Data lives in n8n workflow static data. That's fine for one user, but export the workflow occasionally as a backup.

## Where this lives (workspace rules)
- Web app: its own repo, `BusinessBlueprintHQ/business-blueprint-event-prep`.
- n8n export: also copy it to `bb-hub/brands/business-blueprint/automations/n8n/n8n-event-prep.json`.
