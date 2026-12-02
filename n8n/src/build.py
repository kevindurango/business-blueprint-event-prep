# Rebuilds ../n8n-event-prep.json from the .js sources (common.js is prepended to each Code node).
import json, uuid, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
c = open('common.js').read()
code = lambda f: c + "\n" + open(f).read()
def node(name, type_, ver, pos, params, **kw):
    d = {"parameters": params, "id": str(uuid.uuid4()), "name": name, "type": type_, "typeVersion": ver, "position": pos}
    d.update(kw); return d
L = lambda n: {"main": [[{"node": n, "type": "main", "index": 0}]]}
nodes = [
 node("Setup notes", "n8n-nodes-base.stickyNote", 1, [-60, -360], {"width": 820, "height": 270, "content":
  "## Event prep backend (Vercel app + Flock + Google Calendar)\n"
  "1. **Web app API**: create a *Header Auth* credential (name `x-api-key`, value = long random string). Put the same value in Vercel as `N8N_API_KEY`.\n"
  "2. **Get calendar events**: replace REPLACE_WITH_EVENTS_CALENDAR_ID and choose a Google Calendar OAuth2 credential.\n"
  "3. **Post to Flock channel**: paste your channel's Incoming Webhook URL.\n"
  "4. Optional `/event` slash command: Flock app Event Listener URL = production URL of *Flock /event command*.\n"
  "5. CONFIG block (APP_URL, templates) sits at the top of every Code node; keep them identical. Source: n8n/src/common.js.\n"
  "6. Workflow settings → timezone. Then activate."}),
 node("Web app API", "n8n-nodes-base.webhook", 2, [0, 0], {"httpMethod": "POST", "path": "event-prep-api", "authentication": "headerAuth",
   "responseMode": "responseNode", "options": {}}, webhookId=str(uuid.uuid4())),
 node("Handle API action", "n8n-nodes-base.code", 2, [240, 0], {"jsCode": code('api.js')}),
 node("Return state", "n8n-nodes-base.respondToWebhook", 1.1, [480, 0], {"respondWith": "firstIncomingItem", "options": {}}),
 node("Every hour", "n8n-nodes-base.scheduleTrigger", 1.2, [0, 220], {"rule": {"interval": [{"field": "hours", "hoursInterval": 1}]}}),
 node("Get calendar events", "n8n-nodes-base.httpRequest", 4.2, [240, 220], {
   "url": "https://www.googleapis.com/calendar/v3/calendars/REPLACE_WITH_EVENTS_CALENDAR_ID/events",
   "authentication": "predefinedCredentialType", "nodeCredentialType": "googleCalendarOAuth2Api",
   "sendQuery": True, "queryParameters": {"parameters": [
     {"name": "singleEvents", "value": "true"}, {"name": "orderBy", "value": "startTime"}, {"name": "maxResults", "value": "250"},
     {"name": "timeMin", "value": "={{ $today.toISO() }}"}, {"name": "timeMax", "value": "={{ $today.plus({ days: 100 }).toISO() }}"}]},
   "options": {}}, onError="continueRegularOutput"),
 node("Sync calendar → checklists", "n8n-nodes-base.code", 2, [480, 220], {"jsCode": code('sync-calendar.js')}),
 node("Daily 8:30am", "n8n-nodes-base.scheduleTrigger", 1.2, [0, 420], {"rule": {"interval": [{"field": "cronExpression", "expression": "30 8 * * *"}]}}),
 node("Build daily digest", "n8n-nodes-base.code", 2, [480, 420], {"jsCode": code('build-reminders.js')}),
 node("Post to Flock channel", "n8n-nodes-base.httpRequest", 4.2, [740, 320], {"method": "POST",
   "url": "https://api.flock.com/hooks/sendMessage/REPLACE_WITH_YOUR_INCOMING_WEBHOOK_ID",
   "sendBody": True, "specifyBody": "json", "jsonBody": "={{ JSON.stringify({ text: $json.text }) }}", "options": {}}),
 node("Flock /event command", "n8n-nodes-base.webhook", 2, [0, 640], {"httpMethod": "POST", "path": "flock-event-prep",
   "responseMode": "responseNode", "options": {}}, webhookId=str(uuid.uuid4())),
 node("Handle Flock command", "n8n-nodes-base.code", 2, [240, 640], {"jsCode": code('handle-command.js')}),
 node("Reply to Flock", "n8n-nodes-base.respondToWebhook", 1.1, [480, 640], {"respondWith": "firstIncomingItem", "options": {}}),
]
conn = {"Web app API": L("Handle API action"), "Handle API action": L("Return state"),
 "Every hour": L("Get calendar events"), "Get calendar events": L("Sync calendar → checklists"),
 "Sync calendar → checklists": L("Post to Flock channel"), "Daily 8:30am": L("Build daily digest"), "Build daily digest": L("Post to Flock channel"),
 "Flock /event command": L("Handle Flock command"), "Handle Flock command": L("Reply to Flock")}
json.dump({"name": "Event prep backend", "nodes": nodes, "connections": conn, "active": False,
  "settings": {"executionOrder": "v1", "timezone": "Australia/Sydney"}, "pinData": {}}, open('../n8n-event-prep.json', 'w'), indent=2)
print("built n8n-event-prep.json")
