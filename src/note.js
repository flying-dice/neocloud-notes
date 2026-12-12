// What a note is and how the window words it: the API's rules (so a limit holds whoever changes a note), the first line
// as the title, the clock and the date groups of the list. No state lives here.

export const LIMIT = { body: 20000, folder: 60, title: 120, keepDays: 30 };
const DAY = 86400000;
const segmenter = new Intl.Segmenter();

export const length = text => { let n = 0; for (const _ of segmenter.segment(text)) n++; return n; };
export const clipChars = (text, max) => {
  let out = '', n = 0;
  for (const { segment } of segmenter.segment(text)) { if (n++ === max) break; out += segment; }
  return out;
};
const linesOf = body => body.split(/\r\n|[\n\r\u2028\u2029]/).map(line => line.trim()).filter(Boolean);
export const titleOf = body => clipChars(linesOf(body)[0] || '', LIMIT.title) || 'New Note';
export const previewOf = body => linesOf(body)[1] || 'No additional text';
export const isBlank = body => body.trim() === '';
export const wordsOf = query => query.toLowerCase().split(/\s+/).filter(Boolean);

export function checkFolder(raw, others) {
  const name = raw.trim();
  if (!name) return null;
  if (length(name) > LIMIT.folder) return 'Use ' + LIMIT.folder + ' characters or fewer.';
  if (['all notes', 'recently deleted'].includes(name.toLowerCase())) return '“' + name + '” is already a place in Notes. Choose another name.';
  if (others.some(other => other.toLowerCase() === name.toLowerCase())) return 'There is already a folder called “' + name + '”.';
  return null;
}

export const limitNote = n => (n >= LIMIT.body ? 'The limit is 20,000 characters. Text beyond it is not kept.'
  : n >= 19000 ? n.toLocaleString('en-GB') + ' of 20,000 characters' : null);

/** The note is one text: its first line shows as the title and the rest as the body. */
export function splitNote(text) {
  const nl = text.indexOf('\n');
  return nl < 0 ? [text, '', false] : [text.slice(0, nl), text.slice(nl + 1), true];
}

// The clock: the demo's fixed UTC clock in en-GB, otherwise the person's own.
const clock = { now: () => Date.now(), timeZone: undefined, locale: undefined };
export function useFixedClock(ms) {
  Object.assign(clock, { now: () => ms, timeZone: 'UTC', locale: 'en-GB' });
}
export const now = () => clock.now();
const dtf = options => new Intl.DateTimeFormat(clock.locale, { timeZone: clock.timeZone, ...options });
const dayStart = ms => {
  const parts = dtf({ year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(ms);
  const part = type => Number(parts.find(x => x.type === type).value);
  return Date.UTC(part('year'), part('month') - 1, part('day'));
};
const dayGap = ms => Math.round((dayStart(now()) - dayStart(Math.min(ms, now()))) / DAY);
export const hhmm = ms => dtf({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);
export const rowTime = ms => {
  const gap = dayGap(ms);
  return gap === 0 ? hhmm(ms) : gap === 1 ? 'Yesterday' : gap > 1 && gap < 7 ? dtf({ weekday: 'long' }).format(ms)
    : dtf({ day: '2-digit', month: '2-digit', year: 'numeric' }).format(ms);
};
export const longDate = ms => dtf({ day: 'numeric', month: 'long', year: 'numeric' }).format(ms);
export const editedLine = ms => 'Edited ' + longDate(ms) + ' at ' + hhmm(ms);

function headingOf(note) {
  if (note.pinned) return 'Pinned';
  const gap = dayGap(note.edited);
  if (gap === 0) return 'Today';
  if (gap === 1) return 'Yesterday';
  if (gap <= 7) return 'Previous 7 Days';
  if (gap <= 30) return 'Previous 30 Days';
  const year = ms => dtf({ year: 'numeric' }).format(ms);
  return year(note.edited) === year(now()) ? dtf({ month: 'long' }).format(note.edited) : year(note.edited);
}

/** Pinned first, then by date, newest first, under the list's headings. */
export function grouped(notes) {
  const sorted = notes.slice().sort((a, b) => b.edited - a.edited);
  const groups = [];
  for (const note of sorted.filter(x => x.pinned).concat(sorted.filter(x => !x.pinned))) {
    const heading = headingOf(note);
    let group = groups.find(x => x.heading === heading);
    if (!group) groups.push(group = { heading, notes: [] });
    group.notes.push(note);
  }
  return groups;
}
