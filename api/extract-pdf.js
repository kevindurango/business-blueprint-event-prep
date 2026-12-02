// Reads a members-calendar PDF with Claude and returns a structured event list for the Import preview.
// Nothing is saved here: the browser shows the result for review, then sends the chosen events to n8n.
import Anthropic from '@anthropic-ai/sdk';
import { isAuthed, readBody } from '../lib/auth.js';

const CATEGORIES = [
  'bb_conference', 'masters', 'wealth_building_summit', 'intl_conference', 'igrow', 'work_week',
  'workshop_wednesday', 'dale_direct', 'deep_dive', 'ai_monthly', 'online_round_table',
  'marketing_monday', 'ai_friday', 'adventure_club', 'other',
];

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['year', 'calendar_name', 'updated', 'events', 'holidays', 'warnings'],
  properties: {
    year: { type: 'integer' },
    calendar_name: { type: 'string', description: 'Title of the calendar, e.g. "Business Blueprint Members 2027"' },
    updated: { type: 'string', description: 'The "Updated ..." date printed on the calendar, or empty string' },
    events: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'category', 'start', 'end', 'note'],
        properties: {
          name: { type: 'string' },
          category: { type: 'string', enum: CATEGORIES },
          start: { type: 'string', description: 'YYYY-MM-DD' },
          end: { type: 'string', description: 'YYYY-MM-DD, same as start for one-day events' },
          note: { type: 'string', description: 'Anything uncertain about this event, or empty string' },
        },
      },
    },
    holidays: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'date'],
        properties: { name: { type: 'string' }, date: { type: 'string', description: 'YYYY-MM-DD' } },
      },
    },
    warnings: { type: 'array', items: { type: 'string' }, description: 'Anything on the page you could not read confidently' },
  },
};

const PROMPT = `This PDF is a Business Blueprint members calendar: a year grid with one row per month and one column per day, coloured by a legend.

List every event on it. Use these categories and names:
- bb_conference: "Business Blueprint Conference (In-Person)". A block of consecutive days made of a Masterclass day (dark grey), Business Blueprint conference days (mid blue) and a Round Table day (light grey) is ONE event. Use the first day as start and the last as end.
- masters: "Masters Event" (light pink).
- wealth_building_summit: "Wealth Building Summit" (green, may be labelled WBS).
- intl_conference: Business Blueprint International Conference (hot pink), e.g. "BALESIN Fast Track" and "BALESIN Elite". Use the label printed on the bar, and give each labelled segment its own event.
- igrow: "iGROW in the Philippines" (orange).
- work_week: "Work Week @ WrkPod" (mint green). It runs Monday to Friday even when another event's colour covers a day in the middle, so treat the whole run as one event.
- workshop_wednesday: "Workshop Wednesday" (bright blue cell). One event per day.
- dale_direct: "Dale Direct" (amber/orange strip in the lower half of a day cell, usually under a Workshop Wednesday). One event per day.
- deep_dive: "Deep Dive" (maroon). One event per day.
- ai_monthly: "AI Monthly" (teal).
- online_round_table: "Online Round Table" (pale grey day, Platinum only).
- marketing_monday: "Marketing Monday" (sky blue). ai_friday: "AI Friday" (purple).
- adventure_club: "BB Adventure Club" or similar, drawn as a labelled line spanning days. Use where the line starts and ends, and add a note that the dates come from a line.
- other: anything else that is clearly an event. Use its printed label as the name.

Main public holidays (yellow, such as Easter and Christmas) go in "holidays", one entry per day, not in "events".

Rules:
- Read each day number in its own cell. Work out the date from the month row and the number printed in the cell, not from the column position, because some months start a week later on the grid.
- Grey cells with no number are padding, not events.
- Ignore the legend boxes at the top and bottom of the page.
- If a cell's colour is ambiguous, still include your best guess and explain it in "note".
- Put anything you could not read in "warnings".`;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  if (!isAuthed(req)) return res.status(401).json({ ok: false, error: 'Not signed in' });
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(501).json({ ok: false, error: 'Reading PDFs needs ANTHROPIC_API_KEY in Vercel. You can still import a JSON file.' });
  }

  const { pdf } = readBody(req);
  if (typeof pdf !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(pdf.slice(0, 200))) {
    return res.status(400).json({ ok: false, error: 'Send the PDF as base64 in a "pdf" field' });
  }
  if (pdf.length > 4_000_000) return res.status(413).json({ ok: false, error: 'PDF is too large (max about 3 MB)' });
  if (!Buffer.from(pdf.slice(0, 8), 'base64').toString('latin1').startsWith('%PDF')) {
    return res.status(400).json({ ok: false, error: 'That file is not a PDF' });
  }

  const client = new Anthropic();
  try {
    const stream = client.beta.messages.stream({
      model: 'claude-opus-5-5',
      max_tokens: 64000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: 'high', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{
        role: 'user',
        content: [
          { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdf } },
          { type: 'text', text: PROMPT },
        ],
      }],
    });
    const message = await stream.finalMessage();

    if (message.stop_reason === 'refusal') {
      return res.status(422).json({ ok: false, error: 'Claude declined to read this file. Try importing a JSON file instead.' });
    }
    if (message.stop_reason === 'max_tokens') {
      return res.status(422).json({ ok: false, error: 'The calendar was too long to read in one go. Try splitting the PDF.' });
    }
    const text = message.content.filter(b => b.type === 'text').map(b => b.text).join('');
    let data;
    try { data = JSON.parse(text); } catch { return res.status(502).json({ ok: false, error: 'Could not understand the reply. Please try again.' }); }

    const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
    data.events = (data.events || []).filter(e => isDate(e.start)).map(e => ({ ...e, end: isDate(e.end) && e.end >= e.start ? e.end : e.start }));
    data.holidays = (data.holidays || []).filter(h => isDate(h.date));
    return res.status(200).json({ ok: true, ...data, usage: { input_tokens: message.usage.input_tokens, output_tokens: message.usage.output_tokens } });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return res.status(500).json({ ok: false, error: 'ANTHROPIC_API_KEY is not valid' });
    if (error instanceof Anthropic.RateLimitError) return res.status(429).json({ ok: false, error: 'Claude is busy (rate limited). Try again in a minute.' });
    if (error instanceof Anthropic.BadRequestError) return res.status(400).json({ ok: false, error: `Claude rejected the request: ${error.message}` });
    if (error instanceof Anthropic.APIError) return res.status(502).json({ ok: false, error: `Claude API error ${error.status ?? ''}`.trim() });
    return res.status(502).json({ ok: false, error: 'Could not reach Claude' });
  }
}
