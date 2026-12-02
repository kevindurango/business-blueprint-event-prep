// ----- Hourly: create/update checklists from the Events calendar (recurring events included) -----
const resp = $input.first().json;
if (!Array.isArray(resp.items)) return [];

const TZ = $now.zoneName;
const notices = [];
const seen = new Set();
const byCal = {};
Object.values(store.events).forEach(e => { if (e.calId) byCal[e.calId] = e; });

for (const ce of resp.items) {
  if (ce.status === 'cancelled' || !ce.start) continue;
  const name = (ce.summary || 'Untitled event').trim();
  const type = pickTemplate(name);
  if (type === 'none') continue;
  let date, time = null;
  if (ce.start.date) date = ce.start.date;
  else { const dt = DateTime.fromISO(ce.start.dateTime).setZone(TZ); date = dt.toISODate(); time = dt.toFormat('HH:mm'); }
  seen.add(ce.id);

  const ev = byCal[ce.id];
  if (!ev) {
    const nev = createEvent({ name, date, time, type, source: 'calendar', calId: ce.id });
    const dueNow = nev.tasks.filter(t => t.due === today).length;
    notices.push(`🆕 #${nev.id} ${name} · ${fmt(date)} · ${TEMPLATES[type].label} (${nev.tasks.length} tasks${dueNow ? `, ${dueNow} due today` : ''})`);
    continue;
  }
  if (ev.archived) continue;
  ev.name = name; ev.missing = false;
  if (ev.date !== date || ev.time !== time) {
    const was = `${fmt(ev.date)}${ev.time ? ' ' + ev.time : ''}`;
    ev.date = date; ev.time = time;
    recomputeDue(ev);
    notices.push(`🔁 #${ev.id} ${name} moved: ${was} → ${fmt(date)}${time ? ' ' + time : ''}. Deadlines moved too.` + (ev.type === 'ateam' ? '\n   ' + ATEAM_CHANGE_NOTE : ''));
  }
}

const horizon = addDays(today, CONFIG.CALENDAR_LOOKAHEAD_DAYS);
Object.values(store.events).forEach(ev => {
  if (ev.archived || ev.source !== 'calendar' || ev.missing || seen.has(ev.calId)) return;
  if (ev.date >= today && ev.date <= horizon) {
    ev.missing = true;
    notices.push(`❓ #${ev.id} ${ev.name} (${fmt(ev.date)}) is no longer on the calendar. Archive it in the app if it was cancelled.`);
  }
});
if (!notices.length) return [];
return [{ json: { text: `🗓️ Calendar changes\n${notices.join('\n')}\n\n${CONFIG.APP_URL}` } }];
