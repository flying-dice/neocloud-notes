import { observeWorkspaceBreakpointFocus } from "./uikit.js";

const params = new URLSearchParams(location.search);
const demo = params.has("demo");

// ======== rules (the same as the API's, so a limit holds whoever changes a note) ========
const LIMIT = { body: 20000, folder: 60, title: 120, keepDays: 30 };
const DAY = 86400000;
const segmenter = new Intl.Segmenter();
const length = (text) => { let n = 0; for (const _ of segmenter.segment(text)) n++; return n; };
const clipChars = (text, max) => { let out = "", n = 0; for (const { segment } of segmenter.segment(text)) { if (n++ === max) break; out += segment; } return out; };
const linesOf = (body) => body.split(/\r\n|[\n\r\u2028\u2029]/).map((l) => l.trim()).filter(Boolean);
const titleOf = (body) => clipChars(linesOf(body)[0] || "", LIMIT.title) || "New Note";
const previewOf = (body) => linesOf(body)[1] || "No additional text";
const isBlank = (body) => body.trim() === "";
const wordsOf = (q) => q.toLowerCase().split(/\s+/).filter(Boolean);
function checkFolder(raw, others) {
  const name = raw.trim();
  if (!name) return null;
  if (length(name) > LIMIT.folder) return "Use " + LIMIT.folder + " characters or fewer.";
  if (["all notes", "recently deleted"].includes(name.toLowerCase())) return "“" + name + "” is already a place in Notes. Choose another name.";
  if (others.some((o) => o.toLowerCase() === name.toLowerCase())) return "There is already a folder called “" + name + "”.";
  return null;
}
const limitNote = (n) => (n >= LIMIT.body ? "The limit is 20,000 characters. Text beyond it is not kept." : n >= 19000 ? n.toLocaleString("en-GB") + " of 20,000 characters" : null);

// ======== clock and formatting: a fixed UTC clock and en-GB in the demo, the person's own otherwise ========
const CLOCK = Date.UTC(2026, 5, 9, 10, 30);
const tz = demo ? "UTC" : undefined, locale = demo ? "en-GB" : undefined;
const now = () => (demo ? CLOCK : Date.now());
const dtf = (opts) => new Intl.DateTimeFormat(locale, { timeZone: tz, ...opts });
const dayStart = (ms) => { const p = dtf({ year: "numeric", month: "numeric", day: "numeric" }).formatToParts(ms); const g = (t) => Number(p.find((x) => x.type === t).value); return Date.UTC(g("year"), g("month") - 1, g("day")); };
const dayGap = (ms) => Math.round((dayStart(now()) - dayStart(Math.min(ms, now()))) / DAY);
const hhmm = (ms) => dtf({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ms);
const rowTime = (ms) => { const g = dayGap(ms); return g === 0 ? hhmm(ms) : g === 1 ? "Yesterday" : g > 1 && g < 7 ? dtf({ weekday: "long" }).format(ms) : dtf({ day: "2-digit", month: "2-digit", year: "numeric" }).format(ms); };
const longDate = (ms) => dtf({ day: "numeric", month: "long", year: "numeric" }).format(ms);
const editedLine = (ms) => "Edited " + longDate(ms) + " at " + hhmm(ms);
function headingOf(n) {
  if (n.pinned) return "Pinned";
  const g = dayGap(n.edited);
  if (g === 0) return "Today"; if (g === 1) return "Yesterday"; if (g <= 7) return "Previous 7 Days"; if (g <= 30) return "Previous 30 Days";
  const year = (ms) => dtf({ year: "numeric" }).format(ms);
  return year(n.edited) === year(now()) ? dtf({ month: "long" }).format(n.edited) : year(n.edited);
}
function grouped(notes) {
  const sorted = notes.slice().sort((a, b) => b.edited - a.edited);
  const out = [];
  for (const n of sorted.filter((x) => x.pinned).concat(sorted.filter((x) => !x.pinned))) {
    const h = headingOf(n); let g = out.find((x) => x.heading === h);
    if (!g) out.push(g = { heading: h, notes: [] });
    g.notes.push(n);
  }
  return out;
}

// ======== data: the API, or the offline fixture (the Swift prototype's sample notes) ========
class RemoteStore {
  async call(path, options = {}) {
    const response = await fetch(new URL("api/" + path, document.baseURI), { ...options, headers: options.body ? { "content-type": "application/json" } : undefined });
    if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || "Notes couldn’t be reached."); }
    return response.status === 204 ? null : response.json();
  }
  board() { return this.call("board"); }
  search(q) { return this.call("search?q=" + encodeURIComponent(q)).then((r) => r.ids); }
  get(id) { return this.call("notes/" + id); }
  create(folder) { return this.call("notes", { method: "POST", body: JSON.stringify({ folder }) }); }
  save(id, text) { return this.call("notes/" + id, { method: "PUT", body: JSON.stringify({ text }) }); }
  pin(id, pinned) { return this.call("notes/" + id + "/pin", { method: "POST", body: JSON.stringify({ pinned }) }); }
  move(id, folder) { return this.call("notes/" + id + "/move", { method: "POST", body: JSON.stringify({ folder }) }); }
  trash(id) { return this.call("notes/" + id + "/trash", { method: "POST" }); }
  recover(id) { return this.call("notes/" + id + "/recover", { method: "POST" }); }
  purge(id) { return this.call("notes/" + id, { method: "DELETE" }); }
  addFolder(name) { return this.call("folders", { method: "POST", body: JSON.stringify({ name }) }); }
  deleteFolder(id) { return this.call("folders/" + id, { method: "DELETE" }); }
}
const at = (y, m, d, h = 9, mi = 0) => Date.UTC(y, m - 1, d, h, mi);
const longFolderName = "Quarterly-planning-roadmap-reviews-and-retrospectives-2026-1";
const longFirst = "ThisIsOneVeryLongFirstLineWithNoSpacesInItAtAllSoItRunsFarPastTheEdgeOfAnyPhoneScreenAndHasToBeCutShortInTheListRowButShownWholeInTheNote";
const longLink = "https://example.com/projects/quarterly-planning/roadmap/reviews?owner=sam&from=2026-04-01&to=2026-06-30&view=timeline&include=retrospectives";
const longToken = "a3f9c2e1b7d84056a3f9c2e1b7d84056a3f9c2e1b7d84056a3f9c2e1b7d84056a3f9c2e1b7d84056";
class DemoStore {
  constructor() {
    this.folders = [{ id: 1, name: "Notes" }, { id: 2, name: "Work" }, { id: 3, name: "Recipes" }];
    const n = (id, folder, text, edited, extra = {}) => ({ id, folder, text, pinned: false, edited, deleted: null, ...extra });
    this.notes = [
      n(1, 1, "Groceries\nOat milk, eggs, spinach, lemons\n\n- Sourdough from the market\n- Coffee beans (the dark roast)\n- Candles for Sunday", at(2026, 6, 9, 9, 41), { pinned: true }),
      n(2, 1, "Trip to Lisbon\nFlights Thursday 18:40, hotel near Alfama\n\nPack: adapter, walking shoes, the good camera.\nBook the tram 28 early, it gets crowded after ten.", at(2026, 6, 8, 20, 5)),
      n(3, 2, "Standup notes\nBlocked on the API review until Wednesday\n\n- Ship the export fix\n- Ask Priya about the rollout window", at(2026, 6, 9, 8, 15), { pinned: true }),
      n(4, 3, "Sourdough starter\nFeed twice a day at 1:1:1 until it doubles in four hours.\n\nDiscard half before each feed.", at(2026, 6, 6, 18, 30)),
      n(5, 2, "Quarterly goals\nFewer meetings, longer focus blocks\n\n1. Finish the migration\n2. Write the onboarding guide\n3. Mentor two people", at(2026, 5, 28, 14, 0)),
      n(6, 1, "Book list\nThe Overstory, Piranesi, The Dispossessed", at(2026, 4, 2, 21, 10)),
      n(7, 1, "Gift ideas for Sam\nA field notebook, good pencils, the print from the market", at(2025, 12, 3, 19, 0)),
      n(8, 3, "Pancakes\nOne cup flour, one egg, one cup milk, a pinch of salt.", at(2026, 6, 9, 7, 50)),
      n(9, 1, "Old shopping list\nBatteries, string, tape", at(2026, 6, 3, 12, 0), { deleted: at(2026, 6, 4, 9, 0) }),
      n(10, 2, "Draft email to the landlord\nHi, the boiler has been making a noise since Monday.", at(2026, 5, 18, 16, 20), { deleted: at(2026, 5, 20, 9, 0) }),
    ];
    this.next = 100;
  }
  clear() { this.notes = []; }
  addLongContent() {
    if (this.folders.some((f) => f.id === 4)) return;
    this.folders.push({ id: 4, name: longFolderName });
    this.notes.push({ id: 11, folder: 4, text: longFirst + "\n" + longLink + "\n\nThe plan is in the link above. Keep this token somewhere safe:\n" + longToken + "\n\nNothing else changes until the review.", pinned: false, edited: at(2026, 6, 9, 10, 5), deleted: null });
    this.notes.push({ id: 12, folder: 4, text: "Short note\nIn the folder with the long name", pinned: false, edited: at(2026, 6, 9, 9, 55), deleted: null });
  }
  find(id) { const n = this.notes.find((x) => x.id === id); if (!n) throw new Error("There is no such note."); return n; }
  async board() { return { folders: this.folders.map((f) => ({ ...f })), notes: this.notes.filter((n) => !isBlank(n.text)).map((n) => ({ id: n.id, folder: n.folder, title: titleOf(n.text), preview: previewOf(n.text), pinned: n.pinned, edited: n.edited, deleted: n.deleted })) }; }
  async search(q) { const w = wordsOf(q); return this.notes.filter((n) => n.deleted === null && w.length && w.every((x) => n.text.toLowerCase().includes(x))).map((n) => n.id); }
  async get(id) { return { ...this.find(id) }; }
  async create(folder) { const f = this.folders.find((x) => x.id === folder) || this.folders[0]; const n = { id: ++this.next, folder: f.id, text: "", pinned: false, edited: now(), deleted: null }; this.notes.push(n); return { ...n }; }
  async save(id, text) { const n = this.find(id); if (n.text !== text) { n.text = text; n.edited = now(); } return { ...n }; }
  async pin(id, pinned) { const n = this.find(id); n.pinned = pinned; return { ...n }; }
  async move(id, folder) { const n = this.find(id); n.folder = folder; return { ...n }; }
  async trash(id) { const n = this.find(id); if (isBlank(n.text)) { this.notes = this.notes.filter((x) => x !== n); return null; } n.deleted = now(); n.pinned = false; return { ...n }; }
  async recover(id) { const n = this.find(id); n.deleted = null; if (!this.folders.some((f) => f.id === n.folder)) n.folder = this.folders[0].id; return { ...n }; }
  async purge(id) { this.notes = this.notes.filter((n) => n.id !== id); return null; }
  async addFolder(name) { const f = { id: ++this.next, name: name.trim() }; this.folders.push(f); return f; }
  async deleteFolder(id) {
    for (const n of this.notes) if (n.folder === id && n.deleted === null) { n.deleted = now(); n.pinned = false; }
    this.notes = this.notes.filter((n) => !(n.folder === id && n.deleted !== null && isBlank(n.text)));
    this.folders = this.folders.filter((f) => f.id !== id);
    return null;
  }
}
const data = demo ? new DemoStore() : new RemoteStore();

const state = { folders: [], notes: [], loc: { kind: "all" }, query: "", searchIds: null, selected: null, loadFailed: false, banner: null, sheet: null, sheetError: null };
const S = () => state;
function patch(change) {
  Object.assign(state, change);
  render();
}

const E = { note: null, draft: null, failNext: false, undo: null, saveTimer: null, toastTimer: null };

const announce = (text) => { const el = document.getElementById("live"); el.textContent = ""; setTimeout(() => { el.textContent = text; }, 30); };
const firstFolder = () => S().folders[0];
const folderName = (id) => (S().folders.find((f) => f.id === id) || firstFolder() || { name: "" }).name;
const live = () => S().notes.filter((n) => n.deleted === null);
const trashed = () => S().notes.filter((n) => n.deleted !== null);
const same = (a, b) => a.kind === b.kind && a.id === b.id;
const countOf = (l) => (l.kind === "all" ? live().length : l.kind === "deleted" ? trashed().length : live().filter((n) => n.folder === l.id).length);
const searching = () => S().query.trim() !== "" && S().loc.kind !== "deleted";
function visible() {
  if (searching()) return live().filter((n) => (S().searchIds || []).includes(n.id));
  const l = S().loc;
  return l.kind === "all" ? live() : l.kind === "folder" ? live().filter((n) => n.folder === l.id) : trashed();
}
const placeTitle = () => (S().loc.kind === "all" ? "All Notes" : S().loc.kind === "deleted" ? "Recently Deleted" : folderName(S().loc.id));
const canDeleteFolder = () => S().loc.kind === "folder" && firstFolder() && S().loc.id !== firstFolder().id;
const shown = () => (E.draft !== null ? E.draft : E.note ? E.note.text : "");
const wide = () => medium.matches;
// Anything that changes what's open runs one at a time, so a quick second tap can't interleave with the first.
let queue = Promise.resolve();
const serial = (fn) => (...args) => (queue = queue.then(() => fn(...args)).catch((e) => console.error(e)));

async function refresh() {
  try {
    const board = await data.board();
    const p = { folders: board.folders, notes: board.notes, loadFailed: false };
    if (S().loc.kind === "folder" && !board.folders.some((f) => f.id === S().loc.id)) p.loc = { kind: "all" };
    patch(p);
    if (searching()) await runSearch();
    // An agent's change to the open note appears, unless the person has typed something unsaved.
    if (E.note && E.draft === null) {
      const fresh = S().notes.find((n) => n.id === E.note.id);
      if (fresh && fresh.edited !== E.note.edited) {
        const note = E.note;
        const updated = await data.get(note.id);
        if (E.note === note && E.draft === null) { E.note = updated; render(); }
      }
    }
  } catch (e) { patch({ loadFailed: true }); }
}

// Leaving a note: a blank one is deleted for good; a failed save keeps the person where they are.
async function leave() {
  if (!E.note) { patch({ selected: null }); E.draft = null; return true; }
  if (S().banner) return false;
  const n = E.note;
  if (!(await flushDraft())) return false;
  if (n.deleted === null && isBlank(shown())) {
    try { await data.purge(n.id); } catch (e) { toast(e.message); return false; }
    patch({ notes: S().notes.filter((x) => x.id !== n.id) });
  }
  E.note = null; E.draft = null; patch({ selected: null, banner: null });
  return true;
}
const choose = serial(async (id) => {
  if (E.note && E.note.id === id) { closeFolders(); showPane("note"); return; }   // already open: tapping its row again changes nothing
  if (S().selected !== id && !(await leave())) return;
  try { E.note = await data.get(id); } catch (e) { return toast(e.message); }
  E.draft = null; patch({ selected: id, banner: null });
  closeFolders();
  showPane("note");
});
const show = serial(async (loc) => {
  const hadNote = Boolean(E.note);
  if (!(await leave())) return;
  patch({ loc, query: "", searchIds: null });
  closeFolders();
  if (hadNote) showEmptyDetail();
  if (!wide()) one("#list-title").focus();
});
function showEmptyDetail() {
  showPane("list");
}
const newNote = serial(async () => {
  if (S().loc.kind === "deleted" || !(await leave())) return;
  patch({ query: "", searchIds: null });
  try {
    E.note = await data.create(S().loc.kind === "folder" ? S().loc.id : firstFolder().id); E.draft = null;
    patch({ selected: E.note.id }); await refresh();
    showPane("note");
    document.querySelector(".note-title").focus();
  } catch (e) { toast(e.message); }
});

// The note is one text. Its first line shows as the title (as Notes styles it) and the rest as the body; Enter in the
// title moves on to the body, Backspace at the body's start joins it back, a pasted line break splits the text.
function splitNote(text) {
  const nl = text.indexOf("\n");
  return nl < 0 ? [text, "", false] : [text.slice(0, nl), text.slice(nl + 1), true];
}
function noteFields() {
  const page = document.querySelector(".page-detail");
  return page ? [page.querySelector(".note-title"), page.querySelector(".note-body")] : [null, null];
}
function typeFields() {
  const [t, b] = noteFields();
  if (!t || !b) return;
  type(b.value || b.dataset.split === "1" ? t.value + "\n" + b.value : t.value);
}
function joinBody(t, b, rest) {
  b.value = rest + (b.value || b.dataset.split === "1" ? "\n" + b.value : "");
  b.dataset.split = "1";
}
function titleKey(e) {
  const [t, b] = noteFields();
  if (!t || !b) return;
  if (e.key === "Enter") {
    e.preventDefault();
    const after = t.value.slice(t.selectionEnd);
    t.value = t.value.slice(0, t.selectionStart);
    joinBody(t, b, after);
    typeFields();
    b.focus();
    b.setSelectionRange(after.length, after.length);
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    b.focus();
    b.setSelectionRange(0, 0);
  }
}
function bodyKey(e) {
  const [t, b] = noteFields();
  if (!t || !b || b.selectionStart !== 0 || b.selectionEnd !== 0) return;
  if (e.key === "Backspace") {
    e.preventDefault();
    const nl = b.value.indexOf("\n"), at = t.value.length;
    t.value += nl < 0 ? b.value : b.value.slice(0, nl);
    b.value = nl < 0 ? "" : b.value.slice(nl + 1);
    b.dataset.split = nl < 0 ? "" : "1";
    typeFields();
    t.focus();
    t.setSelectionRange(at, at);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    t.focus();
    t.setSelectionRange(t.value.length, t.value.length);
  }
}
function titlePaste(e) {
  const text = (e.clipboardData && e.clipboardData.getData("text/plain")) || "";
  if (!/[\r\n]/.test(text)) return;
  e.preventDefault();
  const [t, b] = noteFields();
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const after = t.value.slice(t.selectionEnd);
  t.value = t.value.slice(0, t.selectionStart) + lines[0];
  const rest = lines.slice(1).join("\n");
  joinBody(t, b, rest + after);
  typeFields();
  b.focus();
  b.setSelectionRange(rest.length, rest.length);
}
function saveOnBlur() {
  // moving between the title and the body isn't leaving the note
  setTimeout(() => {
    const [t, b] = noteFields();
    if (document.activeElement === t || document.activeElement === b) return;
    if (E.draft !== null && !S().banner) save();
  }, 0);
}

// Saving: about 0.6s after typing stops, on blur, on leaving.
function type(text) {
  if (!E.note || E.note.deleted !== null) return;
  E.draft = clipChars(text, LIMIT.body);
  if (E.draft !== text) updateFields();
  const l = limitNote(length(E.draft)), el = document.querySelector(".page-detail .limit"); if (el) { el.textContent = l || ""; el.hidden = !l; }
  clearTimeout(E.saveTimer);
  if (!S().banner) E.saveTimer = setTimeout(save, 600);
}
let saving = null;
async function save() {
  while (saving) if (!(await saving)) return false;
  saving = saveDraft();
  try { return await saving; } finally { saving = null; }
}

async function flushDraft() {
  while (E.draft !== null) {
    if (S().banner || !(await save())) return false;
  }
  return true;
}

async function saveDraft() {
  clearTimeout(E.saveTimer);
  if (E.draft === null || !E.note) return true;
  const text = E.draft, id = E.note.id;
  try {
    if (E.failNext) { E.failNext = false; throw new Error("fail"); }
    const saved = await data.save(id, text);
    if (E.note && E.note.id === id) { E.note = saved; if (E.draft === text) E.draft = null; }
    patch({ banner: null }); await refresh();
    return true;
  } catch (e) {
    patch({ banner: "Your note couldn’t be saved. The text is still here." });
    announce("Error: " + S().banner);
    return false;
  }
}
async function togglePin() {
  if (!E.note || E.note.deleted !== null) return;
  if (!(await flushDraft())) return;
  try { E.note = await data.pin(E.note.id, !E.note.pinned); await refresh(); render(); } catch (e) { toast(e.message); }
}
async function moveTo(folder) {
  if (!E.note || E.note.deleted !== null) return;
  if (!(await flushDraft())) return;
  try { E.note = await data.move(E.note.id, folder); await refresh(); render(); toast("Moved to " + folderName(folder)); } catch (e) { toast(e.message); }
}
async function leaveDetail() { E.note = null; E.draft = null; patch({ selected: null }); showEmptyDetail(); }
const trash = serial(async (id) => {
  const target = id !== undefined && (!E.note || E.note.id !== id) ? null : E.note;
  if (target || id === undefined) {
    const n = E.note; if (!n || S().banner) return;
    if (!(await flushDraft())) return;
    try {
      if (isBlank(shown())) await data.purge(n.id);
      else { await data.trash(n.id); E.undo = { id: n.id, pinned: n.pinned }; toast("Note deleted", "Undo"); }
    } catch (e) { return toast(e.message); }
    await leaveDetail();
  } else {
    try {
      const pinned = live().find((n) => n.id === id)?.pinned;
      await data.trash(id); E.undo = { id, pinned }; toast("Note deleted", "Undo");
    } catch (e) { return toast(e.message); }
  }
  await refresh();
});
const recover = serial(async () => {
  if (!E.note || E.note.deleted === null) return;
  try { const r = await data.recover(E.note.id); await refresh(); toast("Recovered to " + folderName(r.folder)); } catch (e) { return toast(e.message); }
  await leaveDetail();
});
async function undo() {
  if (E.undo === null) return;
  const { id, pinned } = E.undo;
  E.undo = null;
  try {
    await data.recover(id);
    if (pinned) await data.pin(id, true);
    await refresh();
    await choose(id);
    if (E.note?.id === id) patch({ loc: { kind: "all" }, query: "", searchIds: null });
  } catch (e) { toast(e.message); }
}
const purge = serial(async (id) => {
  try { await data.purge(id); } catch (e) { return toast(e.message); }
  await leaveDetail(); await refresh();
});
async function addFolder() {
  const name = S().sheet;
  try { const folder = await data.addFolder(name); closeSheet(); await refresh(); await show({ kind: "folder", id: folder.id }); } catch (e) { patch({ sheetError: e.message }); }
}
const deleteFolder = serial(async (id) => {
  if (!(await leave())) return;
  try { await data.deleteFolder(id); } catch (e) { return toast(e.message); }
  patch({ loc: { kind: "all" } }); await refresh(); showEmptyDetail();
});
async function runSearch() {
  if (!searching()) return patch({ searchIds: null });
  const query = S().query;
  const results = await data.search(query).catch(() => []);
  if (S().query === query) patch({ searchIds: results });
}


const one = (selector) => document.querySelector(selector);
const workspace = one("#workspace");
const sheet = one("#sheet");
const search = one(".searchbar");
const medium = matchMedia("(min-width: 700px)");
const docked = matchMedia("(min-width: 900px)");
let foldersOpen = false;
let foldersHidden = false;

function showPane(pane) {
  workspace.dataset.pane = pane;
  updateLayout();
  sizeTitle();
  if (!wide()) one(pane === "note" ? "#detail-title" : "#list-title").focus();
}

function closeFolders() {
  foldersOpen = false;
  updateLayout();
}

function toggleFolders() {
  if (docked.matches) foldersHidden = !foldersHidden;
  else foldersOpen = !foldersOpen;
  updateLayout();
  one(workspace.classList.contains("show-primary") ? "#folders-title" : ".show-folders").focus();
}

function updateLayout() {
  const visible = docked.matches ? !foldersHidden : foldersOpen;
  workspace.classList.toggle("show-primary", visible);
  workspace.classList.toggle("ui-workspace--hide-primary", foldersHidden);
  workspace.classList.toggle("show-detail", workspace.dataset.pane === "note");
  one(".page-folders").inert = !visible;
  one(".page-master").inert = (!docked.matches && visible) || (!wide() && workspace.dataset.pane === "note");
  one(".page-detail").inert = (!docked.matches && visible) || (!wide() && workspace.dataset.pane !== "note");
  one(".ui-workspace-scrim").hidden = docked.matches || !visible;
  one(".show-folders").setAttribute("aria-expanded", String(visible));
}

const safe = (value) => String(value).replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]);
const icon = (name, size = 20) => '<ui-image-view rendering-mode="alwaysOriginal" aria-hidden="true" image="' + name + '" point-size="' + size + '"></ui-image-view>';
const control = (action, title, extra = "") =>
  '<ui-button configuration="plain" data-action="' + action + '" title="' + safe(title) + '" ' + extra + '></ui-button>';
const empty = (glyph, title, text, action = "") =>
  '<div class="empty">' + icon(glyph, 42) + '<h3>' + safe(title) + '</h3><p>' + safe(text) + '</p>' + action + '</div>';

const renderedMarkup = new WeakMap();
function replaceContent(node, html) {
  if (renderedMarkup.get(node) === html) return;
  const focused = node.contains(document.activeElement) ? document.activeElement : null;
  const key = focused?.dataset.action;
  const id = focused?.dataset.id;
  renderedMarkup.set(node, html);
  node.innerHTML = html;
  if (key) Array.from(node.querySelectorAll("[data-action]"))
    .find((el) => el.dataset.action === key && el.dataset.id === id)?.focus();
}

function renderFolders() {
  const row = (glyph, title, loc) => {
    const count = countOf(loc);
    const active = same(S().loc, loc);
    return '<button class="ui-list-row ui-list-row--sidebar folder-row" data-action="place" data-testid="notes-folder-' +
      (loc.id ?? loc.kind) + '" data-kind="' + loc.kind + '" data-id="' + (loc.id ?? "") +
      '" aria-label="' + safe(title) + ', ' + count + ' note' + (count === 1 ? "" : "s") + '"' +
      (active ? ' aria-current="true"' : '') + '>' + icon(glyph) + '<span>' + safe(title) + '</span><small>' + count + '</small></button>';
  };
  const folders = S().folders.map((f) => row("folder", f.name, { kind: "folder", id: f.id })).join("");
  replaceContent(one("#folder-rows"), S().loadFailed ? "" : '<h3>Library</h3>' +
    row("tray", "All Notes", { kind: "all" }) + row("trash", "Recently Deleted", { kind: "deleted" }) +
    '<h3>My Folders</h3>' + folders);
}

function renderList() {
  const state = S();
  const vis = visible();
  const deleted = state.loc.kind === "deleted";
  const crossFolder = state.loc.kind === "all" || searching();
  one("#list-title").textContent = placeTitle();
  one(".back").setAttribute("aria-label", "Back to " + placeTitle());
  search.hidden = deleted || state.loadFailed;
  if (search.text !== state.query) search.text = state.query;
  one('[data-action="delete-folder"]').hidden = state.loadFailed || !canDeleteFolder();
  one(".notes-toolbar").hidden = state.loadFailed;
  one(".compose").hidden = deleted;
  one(".notes-count").textContent = vis.length + " Note" + (vis.length === 1 ? "" : "s");

  const row = (n) => {
    const time = rowTime(n.edited);
    const folder = crossFolder ? folderName(n.folder) : "";
    const label = [n.title, time, n.preview, folder && "in " + folder, n.pinned && "pinned"].filter(Boolean).join(", ");
    return '<button class="note-row" data-action="choose" data-testid="notes-note-' + n.id + '" data-id="' + n.id + '" aria-label="' + safe(label) + '"' +
      (n.id === state.selected ? ' aria-current="true"' : '') + '><span class="row-title">' +
      '<span>' + safe(n.title) + '</span>' + (n.pinned ? icon("pin.fill", 14) : "") + '</span><span class="row-preview">' +
      safe(n.preview) + '</span><span class="row-meta"><time>' + safe(time) + '</time>' +
      (folder ? icon("folder", 15) + '<span>' + safe(folder) + '</span>' : "") + '</span></button>';
  };

  let content;
  if (state.loadFailed) {
    content = empty("exclamationmark.triangle", "Notes Didn’t Load", "Notes couldn’t be reached. Check your connection, then try again.", control("refresh", "Try Again"));
  } else if (vis.length) {
    content = grouped(vis).map((g) => '<h3>' + safe(g.heading) + '</h3><div class="note-group">' + g.notes.map(row).join("") + '</div>').join("");
    if (deleted) content += '<p class="list-foot">Deleted notes are removed after ' + LIMIT.keepDays + ' days.</p>';
  } else if (searching()) {
    content = empty("magnifyingglass", "No Results", "No note says “" + state.query + "”.");
  } else if (deleted) {
    content = empty("trash", "No Deleted Notes", "Notes you delete are kept here for " + LIMIT.keepDays + " days.");
  } else {
    content = empty("doc.plaintext", "No Notes", "Notes you write appear here.", control("compose", "New Note"));
  }
  if (searching() && !state.loadFailed) content = '<p class="results-note">Results from all folders</p>' + content;
  replaceContent(one("#note-rows"), content);
}

function sizeTitle() {
  const title = one(".note-title");
  if (!title.offsetWidth) return;
  title.style.height = "auto";
  title.style.height = title.scrollHeight + "px";
}

function updateFields() {
  const [title, body] = noteFields();
  const [first, rest, split] = splitNote(shown());
  if (title.value !== first) title.value = first;
  if (body.value !== rest) body.value = rest;
  body.dataset.split = split ? "1" : "";
  sizeTitle();
}

let renderedNote = null;
function renderDetail() {
  const n = E.note;
  const deleted = Boolean(n && n.deleted !== null);
  one(".note-actions").hidden = !n || deleted;
  one("#deleted-controls").hidden = !deleted;
  one("#edit-note").hidden = !n || deleted;
  one("#read-note").hidden = !deleted;
  one("#empty-note").hidden = Boolean(n) || S().loadFailed;
  replaceContent(one("#empty-note"), empty("doc.plaintext", "No Note Selected", "Pick a note, or start one."));
  if (renderedNote !== n?.id) one("#detail-content").scrollTop = 0;
  renderedNote = n?.id;
  const banner = one(".banner");
  banner.hidden = !S().banner;
  banner.querySelector("p").textContent = S().banner || "";
  const limit = one(".limit");
  limit.textContent = n && !deleted ? limitNote(length(shown())) || "" : "";
  limit.hidden = !limit.textContent;
  const stamps = one(".stamps");
  stamps.textContent = "";
  stamps.removeAttribute("aria-label");
  if (deleted) {
    stamps.textContent = "Deleted " + longDate(n.deleted) + " at " + hhmm(n.deleted) + " · " + editedLine(n.edited);
    const [title, body] = splitNote(n.text);
    replaceContent(one("#read-note"), '<h3 class="readable note-read-title">' + safe(title) +
      '</h3><div class="readable note-read-body">' + safe(body) + '</div>');
  } else if (n) {
    if (!isBlank(shown())) {
      stamps.textContent = longDate(n.edited) + " at " + hhmm(n.edited);
      stamps.setAttribute("aria-label", editedLine(n.edited));
    }
    updateFields();
  }
}

function render() {
  renderFolders();
  renderList();
  renderDetail();
  renderFolderSheet();
  updateLayout();
}

function closeSheet() {
  sheet.close();
}

function openSheet(content, style = "") {
  sheet.className = style ? "ui-sheet " + style : "ui-sheet";
  sheet.innerHTML = content;
  if (!sheet.open) sheet.showModal();
  sheet.querySelector("input, [data-action='cancel']")?.focus();
}

function toast(text, action) {
  announce(text);
  const node = one("#toast");
  node.querySelector("span").textContent = text;
  node.querySelector("ui-button").hidden = action !== "Undo";
  node.hidden = false;
  clearTimeout(E.toastTimer);
  E.toastTimer = setTimeout(() => {
    node.hidden = true;
    E.undo = null;
  }, 4000);
}

function alertFor(kind, id) {
  const count = live().filter((n) => n.folder === id).length;
  const folder = kind === "deleteFolder";
  const title = folder ? "Delete “" + folderName(id) + "”?" : "Delete This Note Forever?";
  const text = folder ? (count ? "Its " + count + " note" + (count === 1 ? "" : "s") +
    " go to Recently Deleted for " + LIMIT.keepDays + " days." : "The folder is empty.") : "It cannot be brought back.";
  openSheet('<h2 id="sheet-title">' + safe(title) + '</h2><p>' + safe(text) + '</p><footer>' +
    control("cancel", "Cancel") + control(folder ? "confirm-folder" : "confirm-note", "Delete", 'class="danger" data-id="' + id + '"') + '</footer>');
}

function openNewFolder(initial = "") {
  S().sheet = initial;
  S().sheetError = null;
  openSheet('<h2 id="sheet-title">New Folder</h2><form id="folder-form"><label>Name<input id="folder-name" autocomplete="off" aria-label="Folder name" aria-describedby="folder-error" placeholder="Recipes"></label>' +
    '<p id="folder-error" role="status"></p><footer>' + control("cancel", "Cancel") +
    control("add-folder", "Add") + '</footer></form>', "folder-sheet");
  renderFolderSheet();
  const input = one("#folder-name");
  input.setSelectionRange(input.value.length, input.value.length);
  input.scrollLeft = input.scrollWidth;
}

function renderFolderSheet() {
  const name = S().sheet;
  const input = one("#folder-name");
  if (name === null || !input) return;
  if (input.value !== name) input.value = name;
  const error = checkFolder(name, S().folders.map((f) => f.name)) || S().sheetError;
  one("#folder-error").textContent = error || "Folders keep related notes together.";
  input.setAttribute("aria-invalid", String(Boolean(error)));
  one('[data-action="add-folder"]').disabled = !name.trim() || Boolean(error);
}

function rowMenu(row) {
  const note = live().find((n) => n.id === Number(row.dataset.id));
  if (!note) return;
  if (E.note?.id === note.id) { noteMenu(); return; }
  const id = 'data-id="' + note.id + '"';
  openSheet('<h2 id="sheet-title">Note actions</h2><div class="menu-actions">' +
    control("row-pin", note.pinned ? "Unpin note" : "Pin note", id) +
    control("row-trash", "Delete note", id + ' class="danger"') + control("cancel", "Cancel") + '</div>', "note-menu");
}

function noteMenu() {
  if (!E.note || E.note.deleted !== null) return;
  openSheet('<h2 id="sheet-title">Note actions</h2><div class="menu-actions">' +
    control("pin", E.note.pinned ? "Unpin note" : "Pin note") + control("move", "Move to folder") +
    control("trash", "Delete note", 'class="danger"') + control("cancel", "Cancel") + '</div>', "note-menu");
}

function moveMenu() {
  const folders = S().folders.map((f) => {
    const selected = E.note?.folder === f.id;
    return '<button class="folder-row" data-action="move-to" data-id="' + f.id + '"' +
      (selected ? ' aria-current="true"' : '') + '>' + icon(selected ? "checkmark" : "folder") + '<span>' + safe(f.name) + '</span></button>';
  }).join("");
  openSheet('<h2 id="sheet-title">Move to folder</h2><div class="menu-actions">' + folders + control("cancel", "Cancel") + '</div>', "note-menu");
}

async function addFolderOnce() {
  const button = one('[data-action="add-folder"]');
  if (!button || button.disabled) return;
  button.disabled = true;
  await addFolder();
  renderFolderSheet();
}

const back = serial(async () => {
  if (await leave()) showEmptyDetail();
});

const actions = {
  folders: toggleFolders,
  back,
  place: (el) => show({ kind: el.dataset.kind, ...(el.dataset.id ? { id: Number(el.dataset.id) } : {}) }),
  choose: (el) => choose(Number(el.dataset.id)),
  compose: newNote,
  "delete-folder": () => alertFor("deleteFolder", S().loc.id),
  "new-folder": () => openNewFolder(),
  "note-actions": noteMenu,
  "add-folder": addFolderOnce,
  cancel: closeSheet,
  pin: () => { closeSheet(); togglePin(); },
  move: moveMenu,
  "move-to": (el) => { closeSheet(); moveTo(Number(el.dataset.id)); },
  trash: () => { closeSheet(); trash(); },
  "row-trash": (el) => { closeSheet(); trash(Number(el.dataset.id)); },
  "row-pin": (el) => {
    closeSheet();
    const note = live().find((n) => n.id === Number(el.dataset.id));
    if (note) data.pin(note.id, !note.pinned).then(refresh).catch((e) => toast(e.message));
  },
  recover,
  forever: () => alertFor("forever", E.note.id),
  "confirm-folder": (el) => { closeSheet(); deleteFolder(Number(el.dataset.id)); },
  "confirm-note": (el) => { closeSheet(); purge(Number(el.dataset.id)); },
  refresh,
  save,
  undo: () => { one("#toast").hidden = true; undo(); },
};

function activate(el) {
  if (!el || el.disabled) return;
  actions[el.dataset.action]?.(el);
}

// Fleet acts on pointerup. A browser click can then hit newly revealed dialog content.
let pointerActivation = false;
let handledPointer = false;
document.addEventListener("pointerdown", (event) => {
  pointerActivation = event.target.closest("ui-button") !== null;
  handledPointer = false;
}, true);
document.addEventListener("keydown", () => { pointerActivation = false; }, true);
document.addEventListener("click", (event) => {
  if (handledPointer && event.detail > 0) {
    handledPointer = false;
    return;
  }
  const target = event.target.closest("button");
  if (target) activate(target);
  else if (event.detail === 0 && event.target.matches("ui-button")) activate(event.target);
});
const rows = one("#note-rows");
rows.addEventListener("contextmenu", (event) => {
  const row = event.target.closest(".note-row");
  if (!row || S().loc.kind === "deleted") return;
  event.preventDefault();
  rowMenu(row);
});
let swipe = null;
rows.addEventListener("pointerdown", (event) => {
  const row = event.target.closest(".note-row");
  if (event.pointerType === "touch" && row) swipe = { id: event.pointerId, row, x: event.clientX, y: event.clientY };
});
rows.addEventListener("pointercancel", () => { swipe = null; });
rows.addEventListener("pointerup", (event) => {
  if (swipe?.id !== event.pointerId) return;
  const start = swipe;
  swipe = null;
  if (start.x - event.clientX > 48 && Math.abs(start.y - event.clientY) < 28 && S().loc.kind !== "deleted") {
    rowMenu(start.row);
  }
});
document.addEventListener("primaryActionTriggered", (event) => {
  if (pointerActivation) handledPointer = true;
  pointerActivation = false;
  activate(event.target);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && foldersOpen && !sheet.open) toggleFolders();
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z" && E.undo !== null && !sheet.open && !event.target.matches("input,textarea")) {
    event.preventDefault();
    actions.undo();
  }
});
sheet.addEventListener("close", () => {
  if (sheet.open) return;
  S().sheet = null;
  S().sheetError = null;
});
sheet.addEventListener("input", (event) => {
  if (event.target.id === "folder-name") patch({ sheet: event.target.value, sheetError: null });
});
sheet.addEventListener("submit", (event) => {
  event.preventDefault();
  addFolderOnce();
});
search.addEventListener("editingChanged", (event) => {
  patch({ query: event.detail.text });
  clearTimeout(E.searchTimer);
  E.searchTimer = setTimeout(runSearch, 200);
});
const [titleField, bodyField] = noteFields();
titleField.addEventListener("keydown", titleKey);
titleField.addEventListener("paste", titlePaste);
bodyField.addEventListener("keydown", bodyKey);
for (const field of [titleField, bodyField]) {
  field.addEventListener("input", () => { typeFields(); sizeTitle(); });
  field.addEventListener("blur", saveOnBlur);
}
window.addEventListener("blur", () => { if (E.draft !== null && !S().banner) save(); });
window.addEventListener("resize", sizeTitle);
function resizeLayout() {
  closeFolders();
  sizeTitle();
}
observeWorkspaceBreakpointFocus(workspace, {
  breakpoints: [medium, docked],
  onChange: resizeLayout,
  fallback(previousFocus) {
    if (previousFocus.matches(".ui-workspace-detail-back")) return one("#detail-title");
    if (docked.matches && !foldersHidden) return one("#folders-title");
    if (!medium.matches && workspace.dataset.pane === "note") return one("#detail-title");
    return one(".show-folders");
  },
});

async function applyKeys(script) {
  for (const token of script.split(",").filter(Boolean)) {
    const i = token.indexOf(":");
    const key = i < 0 ? token : token.slice(0, i);
    const value = i < 0 ? "" : token.slice(i + 1);
    if (key === "empty") { data.clear(); await refresh(); }
    else if (key === "loadfail") patch({ loadFailed: true });
    else if (key === "view") {
      const folder = S().folders.find((f) => f.name === value);
      await show(folder ? { kind: "folder", id: folder.id } : { kind: value === "deleted" ? "deleted" : "all" });
    } else if (key === "select") await choose(Number(value));
    else if ((key === "col" && value === "sidebar") || key === "sidebar") { foldersOpen = true; updateLayout(); }
    else if (key === "search") { patch({ query: value, searchIds: await data.search(value) }); }
    else if (key === "newnote") await newNote();
    else if (key === "failed" && E.note) {
      E.draft = shown() + "\nAnd one more line I was typing";
      E.failNext = true;
      await save();
    } else if (key === "menu") moveMenu();
    else if (key === "toast" && value === "deleted") { await choose(2); await trash(); }
    else if (key === "newfolder") openNewFolder();
    else if (key === "newfolder-error") openNewFolder("recipes");
    else if (key === "newfolder-long") openNewFolder("x".repeat(70));
    else if (key === "longcontent") { data.addLongContent(); await refresh(); await choose(11); }
    else if (key === "alert" && value === "deletefolder" && canDeleteFolder()) alertFor("deleteFolder", S().loc.id);
    else if (key === "alert" && value === "forever" && E.note) alertFor("forever", E.note.id);
  }
}

render();
await refresh();
const script = params.get("keys");
if (demo && script) await applyKeys(script);
else if (wide() && !params.has("keys")) {
  const first = visible().slice().sort((a, b) => b.edited - a.edited)[0];
  if (first) await choose(first.id);
}
window.__ready = true;
setInterval(() => { if (!document.hidden && S().sheet === null) refresh(); }, 5000);
