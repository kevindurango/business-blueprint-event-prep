// ===================== SHARED CONFIG (keep identical in every Code node; source: n8n/src/common.js) =====================
const CONFIG = {
  APP_URL: 'https://REPLACE-WITH-YOUR-APP.vercel.app', // linked from Flock reminders
  DEFAULT_OWNER: 'Me',
  DEFAULT_TEMPLATE: 'standard',       // events whose name matches no keyword below
  SKIP_WEEKENDS: true,                // prep deadlines on Sat/Sun or a holiday move to the working day before
  DAILY_OVERDUE_NUDGE: true,          // daily digest also lists overdue/blocked tasks between checkpoints
  AUTO_ARCHIVE_AFTER_DAYS: 3,
};

// Event name -> template when none is chosen (first match wins). 'none' = no checklist.
const TEMPLATE_MATCH = [
  ['none',          /public holiday|easter|xmas|christmas/i],
  ['ateam',         /a[\s-]?team/i],
  ['international', /balesin|igrow|wrkpod|work\s?week|philippines/i],
  ['monthly',       /deep dive|ai monthly|online round ?table/i],
  ['weekly',        /workshop wednesday|dale direct|marketing monday|ai friday/i],
  ['standard',      /conference|masterclass|round ?table|masters|wealth building|\bwbs\b|summit/i],
];

// t = days BEFORE the event (0 = event day, -1 = T+1)
const STANDARD_PHASES = [
  { t: 30, name: 'Event Setup', tasks: ['Create event in Ontraport', 'Set event details, date and time',
    'Create or update registration forms', 'Set up event registration automation', 'Check event naming conventions'] },
  { t: 21, name: 'Systems Configuration', tasks: ['Update Zoom links in OP', 'Connect the correct forms',
    'Verify form submissions', 'Check automation triggers', 'Verify contact group assignments'] },
  { t: 14, name: 'Testing and Verification', tasks: ['Test registration process', 'Test confirmation emails',
    'Test event reminders', 'Verify Zoom links', 'Check contact segmentation'] },
  { t: 7, name: 'Final Review', tasks: ['Check all event details', 'Verify registration counts',
    'Review reminder email schedules', 'Confirm all automations are active', 'Check for missing registrants or incorrect segments'] },
  { t: 3, name: 'Pre-Event Check', tasks: ['Verify Zoom links again', 'Check upcoming reminder emails',
    'Confirm forms are working', 'Check registrant lists'] },
  { t: 1, name: 'Final Confirmation', tasks: ['Verify all links', 'Confirm event reminders are scheduled',
    'Check final registration numbers', 'Resolve outstanding issues'] },
  { t: 0, name: 'Event Day', tasks: ['Monitor registrations', 'Verify event access links',
    'Check automation activity', 'Monitor registration or access issues'] },
  { t: -1, name: 'Post-Event Tasks', tasks: ['Verify attendance', 'Update event records',
    'Check follow-up emails', 'Review automation performance'] },
];
const STANDARD_CHECKPOINTS = { 30: 'Initial Alert: start event setup', 21: 'Follow-up: check incomplete setup',
  14: 'Progress Check: make sure systems are ready', 7: 'Final Review: identify outstanding tasks',
  3: 'Urgent Check: resolve remaining issues', 1: 'Final Alert: confirm readiness', 0: 'Event Day', '-1': 'Post-Event' };

const TEMPLATES = {
  standard: { label: 'Major event', checkpoints: STANDARD_CHECKPOINTS, phases: STANDARD_PHASES },
  international: {
    label: 'International / travel',
    checkpoints: { 90: 'Early setup: OP, venue and travel', 60: 'Registrations and travel info', ...STANDARD_CHECKPOINTS, 30: 'T-30 check: registrations and payments' },
    phases: [
      { t: 90, name: 'Early Setup', tasks: ['Create event in Ontraport', 'Set event details, dates and pricing',
        'Create registration and payment forms', 'Confirm venue, accommodation and travel logistics'] },
      { t: 60, name: 'Registration and Travel', tasks: ['Set up registration automation', 'Verify contact group assignments',
        'Send travel and visa information to registrants'] },
      { t: 30, name: 'Registration Check', tasks: ['Check registration numbers and payments', 'Check event naming conventions'] },
      ...STANDARD_PHASES.slice(1),
    ],
  },
  monthly: {
    label: 'Monthly online',
    checkpoints: { 14: 'Set up in OP', 10: 'Zoom links and automation', 7: 'Test registration and emails',
      3: 'Pre-event check', 1: 'Final verification', 0: 'Event Day', '-1': 'Post-Event' },
    phases: [
      { t: 14, name: 'Setup', tasks: ['Create event in OP', 'Create or update registration form'] },
      { t: 10, name: 'Configure', tasks: ['Update Zoom links in OP', 'Set up registration automation', 'Verify contact group assignments'] },
      { t: 7, name: 'Test', tasks: ['Test registration process', 'Test confirmation and reminder emails'] },
      { t: 3, name: 'Pre-Event Check', tasks: ['Verify Zoom links again', 'Check registrant list and segments'] },
      { t: 1, name: 'Final', tasks: ['Final verification: links, reminders, registration numbers'] },
      { t: 0, name: 'Event Day', tasks: ['Monitor registrations and access issues'] },
      { t: -1, name: 'Post-Event', tasks: ['Verify attendance', 'Check follow-up and replay emails'] },
    ],
  },
  weekly: {
    label: 'Weekly online',
    checkpoints: { 7: 'Confirm event in OP', 5: 'Zoom link and form', 3: 'Reminder emails', 1: 'Final verification', 0: 'Event Day', '-1': 'Follow-up' },
    phases: [
      { t: 7, name: 'Setup', tasks: ['Create or confirm event in OP'] },
      { t: 5, name: 'Configure', tasks: ['Update Zoom link in OP', 'Check registration form is live'] },
      { t: 3, name: 'Reminders', tasks: ['Check registrant reminder emails are scheduled'] },
      { t: 1, name: 'Final', tasks: ['Verify Zoom link and reminders'] },
      { t: 0, name: 'Event Day', tasks: ['Monitor registrations and access'] },
      { t: -1, name: 'Follow-up', tasks: ['Check replay and follow-up email'] },
    ],
  },
  ateam: {
    label: 'A-Team',
    checkpoints: { 7: 'A-Team setup: Focus Groups + OP events', 5: 'Update automations', 3: 'Verify details and Zoom links',
      2: 'Test registration and reminders', 1: 'Final verification', 0: 'Event Day' },
    phases: [
      { t: 7, name: 'Setup', tasks: ['Update Focus Groups', 'Create events in OP'] },
      { t: 5, name: 'Automations', tasks: ['Update automations'] },
      { t: 3, name: 'Verify', tasks: ['Verify event details and Zoom links'] },
      { t: 2, name: 'Test', tasks: ['Test registration and reminders'] },
      { t: 1, name: 'Final', tasks: ['Final verification'] },
      { t: 0, name: 'Event Day', tasks: ['Monitor event and registrations'] },
    ],
  },
};
const ATEAM_CHANGE_NOTE = '❗ A-Team date/time changed: verify the event records in OP, the Focus Groups and the automation schedules now.';

// ===================== helpers =====================
const store = $getWorkflowStaticData('global');
store.events = store.events || {};
store.nextId = store.nextId || 1;
store.holidays = store.holidays || []; // [{ date, name }] from imported calendars
const today = $today.toISODate();
const D = s => DateTime.fromISO(s);
const fmt = s => D(s).toFormat('ccc d LLL');
const daysUntil = s => Math.round(D(s).diff(D(today), 'days').days);
const addDays = (s, n) => D(s).plus({ days: n }).toISODate();
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && D(s).isValid;
const isTime = s => /^\d{1,2}:\d{2}$/.test(s || '');
const tLabel = t => (t > 0 ? `T-${t}` : t === 0 ? 'Event Day' : `T+${-t}`);
const STATUS = { todo: 'Not Started', progress: 'In Progress', verify: 'For Verification', done: 'Completed', blocked: 'Blocked' };
const ICON = { todo: '⬜', progress: '🔄', verify: '🔍', done: '✅', blocked: '⛔' };
const isOpen = t => t.status !== 'done';
const pickTemplate = name => { for (const [k, re] of TEMPLATE_MATCH) if (re.test(name)) return k; return CONFIG.DEFAULT_TEMPLATE; };

function prepDue(ev, t) {
  let x = D(ev.date).minus({ days: t });
  const hol = new Set(store.holidays.map(h => h.date));
  if (t > 0 && CONFIG.SKIP_WEEKENDS) while (x.weekday > 5 || hol.has(x.toISODate())) x = x.minus({ days: 1 });
  const s = x.toISODate();
  return s < today ? today : s;
}
function recomputeDue(ev) { ev.tasks.forEach(t => { if (isOpen(t) && t.t !== null) t.due = prepDue(ev, t.t); }); }

const eventKey = (name, date) => `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}|${date}`;
function createEvent({ name, date, endDate = null, time = null, type = 'standard', source = 'manual', createdBy = 'import', note = null }) {
  const id = store.nextId++;
  const tasks = [];
  TEMPLATES[type].phases.forEach(p => p.tasks.forEach(task =>
    tasks.push({ phase: p.t === 0 ? 'Event Day' : `${tLabel(p.t)} ${p.name}`, t: p.t, task, status: 'todo', owner: null, note: null, due: null })));
  const ev = { id, name, date, endDate: endDate && endDate > date ? endDate : null, time, type, source, key: eventKey(name, date), note,
    owner: CONFIG.DEFAULT_OWNER, createdBy, createdAt: today, archived: false, tasks };
  recomputeDue(ev);
  store.events[id] = ev;
  return ev;
}
function eventHeader(ev) {
  const n = daysUntil(ev.date);
  const when = n > 0 ? `T-${n}` : n === 0 ? 'TODAY' : `T+${-n}`;
  return `📅 #${ev.id} ${ev.name} [${TEMPLATES[ev.type].label}] · ${fmt(ev.date)}${ev.endDate ? '–' + fmt(ev.endDate) : ''}${ev.time ? ' ' + ev.time : ''} (${when})`;
}
function taskLine(ev, t, i) {
  let extra = '';
  if (isOpen(t)) {
    const d = daysUntil(t.due);
    extra = d < 0 ? ` · ⚠️ overdue (${fmt(t.due)})` : d === 0 ? ' · 🔔 due today' : ` · due ${fmt(t.due)}`;
    if (t.status !== 'todo') extra = ` · ${STATUS[t.status]}` + extra;
  }
  const owner = t.owner && t.owner !== ev.owner ? ` · @${t.owner}` : '';
  const note = t.note ? ` · "${t.note}"` : '';
  return `${ICON[t.status]} ${i + 1}. ${t.task}${owner}${extra}${note}`;
}
function render(ev, full = false) {
  const lines = [eventHeader(ev)];
  const phases = [...new Set(ev.tasks.map(t => t.phase))];
  for (const ph of phases) {
    const items = ev.tasks.map((t, i) => [t, i]).filter(([t]) => t.phase === ph);
    const done = items.filter(([t]) => !isOpen(t)).length;
    if (done === items.length) { lines.push(`✅ ${ph} (${done}/${done})`); continue; }
    const firstDue = items.filter(([t]) => isOpen(t)).map(([t]) => t.due).sort()[0];
    if (!full && daysUntil(firstDue) > 10) { lines.push(`⏳ ${ph} (${done}/${items.length}) · due ${fmt(firstDue)}`); continue; }
    lines.push(`\n${ph} (${done}/${items.length})`);
    items.forEach(([t, i]) => lines.push('  ' + taskLine(ev, t, i)));
  }
  const done = ev.tasks.filter(t => !isOpen(t)).length;
  lines.push(`\nProgress: ${done}/${ev.tasks.length}` + (done === ev.tasks.length ? ' 🎉' : `  ·  /event done ${ev.id} <task #s>  ·  /event full ${ev.id} for every task`));
  return lines.join('\n');
}

// ---- actions shared by the web app API and Flock ----
function applyAction(a, user = 'web') {
  const ev = a.id != null ? store.events[String(a.id)] : null;
  const need = () => { if (!ev) throw new Error('Event not found'); };
  const idxs = () => (Array.isArray(a.tasks) ? a.tasks : [a.task]).map(Number).filter(i => ev.tasks[i]);
  switch (a.action) {
    case 'state': return;
    case 'create': {
      if (!String(a.name || '').trim() || !isDate(a.date)) throw new Error('Name and a valid date are required');
      const type = TEMPLATES[a.type] ? a.type : pickTemplate(a.name);
      return createEvent({ name: a.name.trim(), date: a.date, endDate: isDate(a.endDate) ? a.endDate : null, time: isTime(a.time) ? a.time : null, type: type === 'none' ? 'standard' : type, createdBy: user }).id;
    }
    case 'status': {
      need(); if (!STATUS[a.status]) throw new Error('Unknown status');
      idxs().forEach(i => {
        const t = ev.tasks[i];
        t.status = a.status; t.updatedBy = user; t.updatedAt = today;
        if (a.note !== undefined) t.note = a.note || null; else if (a.status === 'done') t.note = null;
      });
      if (a.status === 'todo') recomputeDue(ev);
      return;
    }
    case 'note': need(); idxs().forEach(i => { ev.tasks[i].note = a.note || null; }); return;
    case 'assign': need(); idxs().forEach(i => { ev.tasks[i].owner = a.owner || null; }); return;
    case 'due': need(); if (!isDate(a.due)) throw new Error('Bad date'); idxs().forEach(i => { ev.tasks[i].due = a.due; ev.tasks[i].t = null; }); return;
    case 'add-task': need(); if (!a.text) throw new Error('Task text required');
      ev.tasks.push({ phase: 'Extra', t: null, task: a.text, status: 'todo', owner: null, note: null, due: isDate(a.due) ? a.due : ev.date }); return;
    case 'remove-task': need(); idxs().sort((x, y) => y - x).forEach(i => ev.tasks.splice(i, 1)); return;
    case 'reschedule': need(); if (!isDate(a.date)) throw new Error('Bad date');
      if (a.endDate !== undefined) ev.endDate = isDate(a.endDate) && a.endDate > a.date ? a.endDate : null;
      else if (ev.endDate) ev.endDate = addDays(ev.endDate, Math.round(D(a.date).diff(D(ev.date), 'days').days));
      ev.date = a.date; ev.key = eventKey(ev.name, ev.date);
      if (a.time !== undefined) ev.time = isTime(a.time) ? a.time : null; recomputeDue(ev); return;
    case 'import': {
      // { events: [{ name, date, endDate?, type, note? }], moves: [{ id, date, endDate? }], archive: [id], holidays: [{ date, name }], source }
      const events = Array.isArray(a.events) ? a.events : [], moves = Array.isArray(a.moves) ? a.moves : [];
      if (events.length + moves.length > 400) throw new Error('Too many events in one import (max 400)');
      const hol = new Map(store.holidays.map(h => [h.date, h]));
      (a.holidays || []).forEach(h => { if (isDate(h.date)) hol.set(h.date, { date: h.date, name: String(h.name || 'Holiday').slice(0, 80) }); });
      store.holidays = [...hol.values()].sort((x, y) => x.date.localeCompare(y.date));
      const existing = new Set(Object.values(store.events).filter(e => !e.archived).map(e => e.key || eventKey(e.name, e.date)));
      let created = 0, skipped = 0;
      for (const e of events) {
        const name = String(e.name || '').trim().slice(0, 200);
        if (!name || !isDate(e.date)) { skipped++; continue; }
        if (existing.has(eventKey(name, e.date))) { skipped++; continue; }
        const type = TEMPLATES[e.type] ? e.type : pickTemplate(name);
        if (type === 'none') { skipped++; continue; }
        createEvent({ name, date: e.date, endDate: isDate(e.endDate) ? e.endDate : null, type, source: 'pdf', createdBy: a.source || 'import', note: e.note ? String(e.note).slice(0, 300) : null });
        existing.add(eventKey(name, e.date)); created++;
      }
      let moved = 0;
      for (const m of moves) {
        const mev = store.events[String(m.id)];
        if (!mev || !isDate(m.date)) continue;
        mev.date = m.date; mev.endDate = isDate(m.endDate) && m.endDate > m.date ? m.endDate : null; mev.key = eventKey(mev.name, mev.date); moved++;
      }
      let archived = 0;
      (a.archive || []).forEach(id => { const x = store.events[String(id)]; if (x && !x.archived) { x.archived = true; archived++; } });
      Object.values(store.events).forEach(x => { if (!x.archived) recomputeDue(x); }); // holidays may have changed
      store.lastImport = { at: today, source: a.source || null, created, moved, archived };
      return { created, skipped, moved, archived };
    }
    case 'rename': need(); if (a.name) ev.name = a.name; return;
    case 'archive': need(); ev.archived = true; return;
    case 'unarchive': need(); ev.archived = false; return;
    default: throw new Error('Unknown action: ' + a.action);
  }
}
function stateView() {
  const events = Object.values(store.events)
    .filter(e => !e.archived || daysUntil(e.date) > -60)
    .sort((a, b) => a.date.localeCompare(b.date));
  const templates = Object.entries(TEMPLATES).map(([key, v]) => ({ key, label: v.label, days: Math.max(...v.phases.map(p => p.t)) }));
  return { today, events, templates, statuses: STATUS, holidays: store.holidays, lastImport: store.lastImport || null };
}
// =================================================================================
