// ----- Flock slash command: /event ... -----
const body = $input.first().json.body || {};
if (body.name !== 'client.slashCommand') return [{ json: {} }]; // app.install etc.

const reply = text => [{ json: { text } }];
const getEvent = x => { const ev = store.events[String(parseInt(x, 10))]; return ev && !ev.archived ? ev : null; };
const user = body.userName || 'someone';
const words = (body.text || '').trim().split(/\s+/).filter(Boolean);
const cmd = (words.shift() || 'help').toLowerCase();
const rest = words.join(' ');

// "<task #s | all | T-30> [note...]" -> { idx: [...], remainder }
function pickTasks(ev, tokens) {
  const idx = new Set(); let k = 0;
  for (; k < tokens.length; k++) {
    const tok = tokens[k].replace(/,$/, '');
    if (/^all$/i.test(tok)) ev.tasks.forEach((_, i) => idx.add(i));
    else if (/^(t[-+]\d+|eventday)$/i.test(tok)) {
      const t = /eventday/i.test(tok) ? 0 : -parseInt(tok.slice(1), 10);
      ev.tasks.forEach((x, i) => { if (x.t === t) idx.add(i); });
    } else if (/^[\d,]+$/.test(tok)) tok.split(',').forEach(n => { const i = parseInt(n, 10) - 1; if (ev.tasks[i]) idx.add(i); });
    else break;
  }
  return { idx: [...idx], remainder: tokens.slice(k).join(' ') };
}

const STATUS_CMDS = { done: 'done', complete: 'done', start: 'progress', progress: 'progress', verify: 'verify', block: 'blocked', blocked: 'blocked', reset: 'todo', undo: 'todo' };

if (cmd === 'new') {
  // /event new <name> | <YYYY-MM-DD> [HH:MM] [| ateam]
  const parts = rest.split('|').map(s => s.trim());
  const [date, time] = (parts[1] || '').split(/\s+/);
  const want = (parts[2] || '').toLowerCase().replace(/[\s-]/g, '');
  let type = TEMPLATES[want] ? want : pickTemplate(parts[0]);
  if (type === 'none') type = 'standard';
  if (!parts[0] || !isDate(date)) return reply('Usage: /event new <name> | <YYYY-MM-DD> [HH:MM] [| standard|international|monthly|weekly|ateam]\ne.g. /event new January Masterclass | 2027-01-15 10:00\n     /event new A-Team Weekly | 2027-01-08 | ateam');
  const ev = createEvent({ name: parts[0], date, time: isTime(time) ? time : null, type, createdBy: user });
  return reply(`Created #${ev.id} from the ${TEMPLATES[type].label} template. Reminders will go to the team channel.\n\n` + render(ev));
}

if (cmd === 'list' || cmd === 'ls') {
  const evs = Object.values(store.events).filter(e => !e.archived).sort((a, b) => a.date.localeCompare(b.date));
  if (!evs.length) return reply('No active events. Add one to the Events calendar or use /event new');
  return reply('Active events:\n' + evs.map(e => {
    const done = e.tasks.filter(t => !isOpen(t)).length;
    const over = e.tasks.filter(t => isOpen(t) && t.due < today).length;
    const blk = e.tasks.filter(t => t.status === 'blocked').length;
    return `#${e.id} ${e.name} [${TEMPLATES[e.type].label}] · ${fmt(e.date)} · ${done}/${e.tasks.length}` +
      (over ? ` · ⚠️ ${over} overdue` : '') + (blk ? ` · ⛔ ${blk} blocked` : '') + ` · ${e.owner}`;
  }).join('\n') + '\n\nDetails: /event show <id>');
}

if (cmd === 'show' || cmd === 'full') { const ev = getEvent(words[0]); return reply(ev ? render(ev, cmd === 'full') : 'Event not found. Try /event list'); }

if (cmd === 'mine') {
  const lines = [];
  Object.values(store.events).filter(e => !e.archived).forEach(e => e.tasks.forEach((t, i) => {
    if (isOpen(t) && (t.owner || e.owner).toLowerCase() === user.split(' ')[0].toLowerCase() && daysUntil(t.due) <= 7)
      lines.push(`#${e.id} ${e.name}: ` + taskLine(e, t, i));
  }));
  return reply(lines.length ? `Your open tasks due in the next 7 days:\n` + lines.join('\n') : 'Nothing due for you in the next 7 days 👍');
}

if (STATUS_CMDS[cmd]) {
  const ev = getEvent(words[0]);
  if (!ev) return reply(`Usage: /event ${cmd} <event id> <task #s | T-14 | all>${cmd.startsWith('block') ? ' <reason>' : ''}`);
  const { idx, remainder } = pickTasks(ev, words.slice(1));
  if (!idx.length) return reply(`Which tasks? e.g. /event ${cmd} ${ev.id} 3 4\n\n` + render(ev));
  const status = STATUS_CMDS[cmd];
  idx.forEach(i => {
    const t = ev.tasks[i];
    t.status = status; t.updatedBy = user; t.updatedAt = today;
    t.note = status === 'blocked' || status === 'verify' ? (remainder || t.note) : status === 'done' ? null : t.note;
  });
  if (status === 'todo') recomputeDue(ev);
  return reply(render(ev));
}

if (cmd === 'assign') {
  // /event assign <id> <task #s | T-x | all> <name>
  const ev = getEvent(words[0]);
  const { idx, remainder } = ev ? pickTasks(ev, words.slice(1)) : { idx: [] };
  if (!ev || !idx.length || !remainder) return reply('Usage: /event assign <event id> <task #s | T-14 | all> <name>');
  idx.forEach(i => { ev.tasks[i].owner = remainder.replace(/^@/, ''); });
  return reply(render(ev));
}

if (cmd === 'owner') {
  const ev = getEvent(words[0]);
  if (!ev || !words[1]) return reply('Usage: /event owner <event id> <name>');
  ev.owner = words.slice(1).join(' ').replace(/^@/, '');
  return reply(render(ev));
}

if (cmd === 'add') {
  // /event add <id> <task> | <YYYY-MM-DD>
  const ev = getEvent(words[0]);
  const [task, due] = words.slice(1).join(' ').split('|').map(s => (s || '').trim());
  if (!ev || !task) return reply('Usage: /event add <event id> <task> | <due YYYY-MM-DD (optional)>');
  ev.tasks.push({ phase: 'Extra', t: null, task, status: 'todo', owner: null, note: null, due: isDate(due) ? due : ev.date });
  return reply(render(ev));
}

if (cmd === 'date') {
  const ev = getEvent(words[0]);
  if (!ev || !isDate(words[1])) return reply('Usage: /event date <event id> <YYYY-MM-DD> [HH:MM]');
  ev.date = words[1]; if (isTime(words[2])) ev.time = words[2];
  recomputeDue(ev);
  return reply((ev.type === 'ateam' ? ATEAM_CHANGE_NOTE + '\n\n' : 'Rescheduled. Open tasks moved to match.\n\n') + render(ev) +
    (ev.source === 'calendar' ? '\n\n(Also change it in the calendar, or the next sync will move it back.)' : ''));
}

if (cmd === 'archive') {
  const ev = getEvent(words[0]);
  if (!ev) return reply('Usage: /event archive <event id>');
  ev.archived = true;
  return reply(`Archived #${ev.id} ${ev.name}. No more reminders for it.`);
}

return reply([
  `Event prep bot. Full tracker: ${CONFIG.APP_URL}`,
  '/event list                              all active events',
  '/event show <id>                         checklist (far-off phases collapsed)',
  '/event full <id>                         every task',
  '/event mine                              your tasks due in the next 7 days',
  '/event done <id> <#s | T-14 | all>       mark Completed  (e.g. /event done 3 1 2 5)',
  '/event start <id> <#s>                   In Progress',
  '/event verify <id> <#s> [note]           For Verification',
  '/event block <id> <#s> <reason>          Blocked',
  '/event reset <id> <#s>                   back to Not Started',
  '/event assign <id> <#s | T-7 | all> <name>   assign tasks',
  '/event owner <id> <name>                 event owner (gets the unassigned tasks)',
  '/event new <name> | <YYYY-MM-DD> [HH:MM] [| template]   add an event by hand',
  '/event add <id> <task> | <date>          add a one-off task',
  '/event date <id> <YYYY-MM-DD> [HH:MM]    reschedule',
  '/event archive <id>                      stop tracking',
].join('\n'));
