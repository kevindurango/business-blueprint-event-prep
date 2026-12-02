// ----- Daily: ONE digest message. Checkpoints (T-30, T-21 ...) + due today + overdue/blocked. Only incomplete tasks. -----
const MAX_TASKS_PER_EVENT = 6, MAX_CHARS = 3500;
const blocks = [];
let soonCount = 0;
const soonEvents = new Set();
const evs = Object.values(store.events).sort((a, b) => a.date.localeCompare(b.date));

for (const ev of evs) {
  if (ev.archived) continue;
  const n = daysUntil(ev.date);
  if (daysUntil(ev.endDate || ev.date) < -CONFIG.AUTO_ARCHIVE_AFTER_DAYS) { ev.archived = true; continue; }
  const open = ev.tasks.map((t, i) => ({ t, i })).filter(({ t }) => isOpen(t));
  if (!open.length) continue;
  open.forEach(({ t }) => { const d = daysUntil(t.due); if (d > 0 && d <= 3) { soonCount++; soonEvents.add(ev.id); } });

  const dueToday = open.filter(({ t }) => daysUntil(t.due) === 0);
  const overdue = open.filter(({ t }) => daysUntil(t.due) < 0);
  const blocked = open.filter(({ t }) => t.status === 'blocked' && daysUntil(t.due) > 0);
  const nudge = CONFIG.DAILY_OVERDUE_NUDGE ? [...overdue, ...blocked] : [];
  const list = [...overdue, ...dueToday, ...blocked].filter(x => dueToday.includes(x) || nudge.includes(x));
  if (!list.length) continue;

  const checkpoint = TEMPLATES[ev.type].checkpoints[n];
  const head = `${eventHeader(ev)}` + (checkpoint ? `\n   📣 ${n > 0 ? 'T-' + n : n === 0 ? 'Event Day' : 'T+' + -n}: ${checkpoint}` : '');
  const lines = list.slice(0, MAX_TASKS_PER_EVENT).map(({ t, i }) => '   ' + taskLine(ev, t, i));
  if (list.length > MAX_TASKS_PER_EVENT) lines.push(`   …and ${list.length - MAX_TASKS_PER_EVENT} more`);
  blocks.push({ urgent: overdue.length > 0 || n <= 1, text: head + '\n' + lines.join('\n') });
}
if (!blocks.length) return [];

blocks.sort((a, b) => b.urgent - a.urgent);
let text = `☀️ Event prep · ${fmt(today)}\n`;
let shown = 0;
for (const b of blocks) {
  if (text.length + b.text.length > MAX_CHARS) break;
  text += '\n' + b.text + '\n'; shown++;
}
if (shown < blocks.length) text += `\n…${blocks.length - shown} more event(s) need attention.\n`;
if (soonCount) text += `\n⏳ Next 3 days: ${soonCount} task(s) across ${soonEvents.size} event(s).`;
text += `\nOpen the tracker: ${CONFIG.APP_URL}`;
return [{ json: { text } }];
