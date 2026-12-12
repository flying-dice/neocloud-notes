// The Notes window's state, its requests and where focus goes. The panes render from `app`.
import { tick } from 'svelte';
import { observeWorkspaceBreakpointFocus } from 'uikit-lit/foundation';
import { DEMO_CLOCK, DemoStore, RemoteStore } from './store.js';
import { LIMIT, checkFolder, clipChars, grouped, isBlank, length, limitNote, splitNote, useFixedClock } from './note.js';

const params = new URLSearchParams(location.search);
const demo = params.has('demo');
if (demo) useFixedClock(DEMO_CLOCK);
const data = demo ? new DemoStore() : new RemoteStore();

const medium = matchMedia('(min-width: 700px)');
const docked = matchMedia('(min-width: 900px)');

export const app = $state({
  folders: [], notes: [], loc: { kind: 'all' }, query: '', searchIds: null, selected: null, loadFailed: false,
  banner: null, note: null, draft: null, pane: 'list', foldersOpen: false, sheet: null, toast: null,
  wide: medium.matches, docked: docked.matches,
});

/** The open note's title and body fields (NoteDetail binds them). */
export const fields = { title: null, body: null };

let failNext = false;
let undoable = null;
let saveTimer;
let toastTimer;
let searchTimer;

const element = id => document.getElementById(id);
const focus = async id => { await tick(); element(id)?.focus(); };

// ======== what the panes show ========
export const firstFolder = () => app.folders[0];
export const folderName = id => (app.folders.find(f => f.id === id) || firstFolder() || { name: '' }).name;
const live = () => app.notes.filter(n => n.deleted === null);
const trashed = () => app.notes.filter(n => n.deleted !== null);
export const same = (a, b) => a.kind === b.kind && a.id === b.id;
export const countOf = loc => (loc.kind === 'all' ? live().length : loc.kind === 'deleted' ? trashed().length
  : live().filter(n => n.folder === loc.id).length);
export const searching = () => app.query.trim() !== '' && app.loc.kind !== 'deleted';
export function visible() {
  if (searching()) return live().filter(n => (app.searchIds || []).includes(n.id));
  const loc = app.loc;
  return loc.kind === 'all' ? live() : loc.kind === 'folder' ? live().filter(n => n.folder === loc.id) : trashed();
}
export const groups = () => grouped(visible());
export const placeTitle = () => (app.loc.kind === 'all' ? 'All Notes' : app.loc.kind === 'deleted' ? 'Recently Deleted' : folderName(app.loc.id));
export const canDeleteFolder = () => app.loc.kind === 'folder' && !!firstFolder() && app.loc.id !== firstFolder().id;
export const shown = () => (app.draft !== null ? app.draft : app.note ? app.note.text : '');
export const foldersShown = () => app.docked || app.foldersOpen;
export const limitText = () => (app.note && app.note.deleted === null ? limitNote(length(shown())) : null);
export const sheetError = () => (app.sheet?.kind === 'folder'
  ? checkFolder(app.sheet.name, app.folders.map(f => f.name)) || app.sheet.error : null);

// Anything that changes what's open runs one at a time, so a quick second tap can't interleave with the first.
let queue = Promise.resolve();
const serial = fn => (...args) => (queue = queue.then(() => fn(...args)).catch(error => console.error(error)));

// ======== panes and focus ========
export function showPane(pane) {
  app.pane = pane;
  void tick().then(sizeTitle);
  if (!app.wide) void focus(pane === 'note' ? 'detail-title' : 'list-title');
}

export function closeFolders() {
  app.foldersOpen = false;
}

export function toggleFolders() {
  if (app.docked) return;
  app.foldersOpen = !app.foldersOpen;
  void focus(app.foldersOpen ? 'folders-title' : 'folders-open');
}

// ======== loading ========
export async function refresh() {
  try {
    const board = await data.board();
    app.folders = board.folders;
    app.notes = board.notes;
    app.loadFailed = false;
    if (app.loc.kind === 'folder' && !board.folders.some(f => f.id === app.loc.id)) app.loc = { kind: 'all' };
    if (searching()) await runSearch();
    // An agent's change to the open note appears, unless the person has typed something unsaved.
    if (app.note && app.draft === null) {
      const fresh = app.notes.find(n => n.id === app.note.id);
      if (fresh && fresh.edited !== app.note.edited) {
        const note = app.note;
        const updated = await data.get(note.id);
        if (app.note === note && app.draft === null) app.note = updated;
      }
    }
  } catch {
    app.loadFailed = true;
  }
}

async function runSearch() {
  if (!searching()) { app.searchIds = null; return; }
  const query = app.query;
  const results = await data.search(query).catch(() => []);
  if (app.query === query) app.searchIds = results;
}

export function search(text) {
  app.query = text;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(runSearch, 200);
}

// ======== opening and leaving notes ========
// Leaving a note: a blank one is deleted for good; a failed save keeps the person where they are.
async function leave() {
  if (!app.note) { app.selected = null; app.draft = null; return true; }
  if (app.banner) return false;
  const note = app.note;
  if (!(await flushDraft())) return false;
  if (note.deleted === null && isBlank(shown())) {
    try { await data.purge(note.id); } catch (error) { toast(error.message); return false; }
    app.notes = app.notes.filter(x => x.id !== note.id);
  }
  app.note = null; app.draft = null; app.selected = null; app.banner = null;
  return true;
}

export const choose = serial(async id => {
  if (app.note && app.note.id === id) { closeFolders(); showPane('note'); return; } // already open: tapping its row again changes nothing
  if (app.selected !== id && !(await leave())) return;
  try { app.note = await data.get(id); } catch (error) { toast(error.message); return; }
  app.draft = null; app.selected = id; app.banner = null;
  closeFolders();
  showPane('note');
});

export const show = serial(async loc => {
  const hadNote = !!app.note;
  if (!(await leave())) return;
  app.loc = loc; app.query = ''; app.searchIds = null;
  closeFolders();
  if (hadNote) showPane('list');
  if (!app.wide) void focus('list-title');
});

export const newNote = serial(async () => {
  if (app.loc.kind === 'deleted' || !(await leave())) return;
  app.query = ''; app.searchIds = null;
  try {
    app.note = await data.create(app.loc.kind === 'folder' ? app.loc.id : firstFolder().id);
    app.draft = null; app.selected = app.note.id;
    await refresh();
    showPane('note');
    await tick();
    fields.title?.focus();
  } catch (error) { toast(error.message); }
});

export const back = serial(async () => {
  if (await leave()) showPane('list');
});

// ======== typing and saving: about 0.6 s after typing stops, on blur and on leaving ========
export function type(text) {
  if (!app.note || app.note.deleted !== null) return;
  app.draft = clipChars(text, LIMIT.body);
  if (app.draft !== text) updateFields();
  clearTimeout(saveTimer);
  if (!app.banner) saveTimer = setTimeout(save, 600);
}

let saving = null;
export async function save() {
  while (saving) if (!(await saving)) return false;
  saving = saveDraft();
  try { return await saving; } finally { saving = null; }
}

async function flushDraft() {
  while (app.draft !== null) {
    if (app.banner || !(await save())) return false;
  }
  return true;
}

async function saveDraft() {
  clearTimeout(saveTimer);
  if (app.draft === null || !app.note) return true;
  const text = app.draft, id = app.note.id;
  try {
    if (failNext) { failNext = false; throw new Error('fail'); }
    const saved = await data.save(id, text);
    if (app.note && app.note.id === id) { app.note = saved; if (app.draft === text) app.draft = null; }
    app.banner = null;
    await refresh();
    return true;
  } catch {
    app.banner = 'Your note couldn’t be saved. The text is still here.';
    return false;
  }
}

export function saveOnBlur() {
  // Moving between the title and the body isn't leaving the note.
  setTimeout(() => {
    if (document.activeElement === fields.title || document.activeElement === fields.body) return;
    if (app.draft !== null && !app.banner) void save();
  }, 0);
}

// The title field shows the note's first line, the body the rest. Enter in the title moves on to the body, Backspace
// at the body's start joins it back, and a pasted line break splits the text.
export function sizeTitle() {
  const title = fields.title;
  if (!title?.offsetWidth) return;
  title.style.height = 'auto';
  title.style.height = title.scrollHeight + 'px';
}

export function updateFields() {
  const { title, body } = fields;
  if (!title || !body) return;
  const [first, rest, split] = splitNote(shown());
  if (title.value !== first) title.value = first;
  if (body.value !== rest) body.value = rest;
  body.dataset.split = split ? '1' : '';
  sizeTitle();
}

export function typeFields() {
  const { title, body } = fields;
  if (!title || !body) return;
  type(body.value || body.dataset.split === '1' ? title.value + '\n' + body.value : title.value);
}

function joinBody(body, rest) {
  body.value = rest + (body.value || body.dataset.split === '1' ? '\n' + body.value : '');
  body.dataset.split = '1';
}

export function titleKey(event) {
  const { title, body } = fields;
  if (event.key === 'Enter') {
    event.preventDefault();
    const after = title.value.slice(title.selectionEnd);
    title.value = title.value.slice(0, title.selectionStart);
    joinBody(body, after);
    typeFields();
    body.focus();
    body.setSelectionRange(after.length, after.length);
  } else if (event.key === 'ArrowDown') {
    event.preventDefault();
    body.focus();
    body.setSelectionRange(0, 0);
  }
}

export function bodyKey(event) {
  const { title, body } = fields;
  if (body.selectionStart !== 0 || body.selectionEnd !== 0) return;
  if (event.key === 'Backspace') {
    event.preventDefault();
    const nl = body.value.indexOf('\n'), at = title.value.length;
    title.value += nl < 0 ? body.value : body.value.slice(0, nl);
    body.value = nl < 0 ? '' : body.value.slice(nl + 1);
    body.dataset.split = nl < 0 ? '' : '1';
    typeFields();
    title.focus();
    title.setSelectionRange(at, at);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    title.focus();
    title.setSelectionRange(title.value.length, title.value.length);
  }
}

export function titlePaste(event) {
  const text = (event.clipboardData && event.clipboardData.getData('text/plain')) || '';
  if (!/[\r\n]/.test(text)) return;
  event.preventDefault();
  const { title, body } = fields;
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const after = title.value.slice(title.selectionEnd);
  title.value = title.value.slice(0, title.selectionStart) + lines[0];
  const rest = lines.slice(1).join('\n');
  joinBody(body, rest + after);
  typeFields();
  body.focus();
  body.setSelectionRange(rest.length, rest.length);
}

// ======== pin, move, delete and recover ========
async function togglePin() {
  if (!app.note || app.note.deleted !== null) return;
  if (!(await flushDraft())) return;
  try { app.note = await data.pin(app.note.id, !app.note.pinned); await refresh(); } catch (error) { toast(error.message); }
}

async function moveTo(folder) {
  if (!app.note || app.note.deleted !== null) return;
  if (!(await flushDraft())) return;
  try { app.note = await data.move(app.note.id, folder); await refresh(); toast('Moved to ' + folderName(folder)); } catch (error) { toast(error.message); }
}

function leaveDetail() { app.note = null; app.draft = null; app.selected = null; showPane('list'); }

const trash = serial(async id => {
  const target = id !== undefined && (!app.note || app.note.id !== id) ? null : app.note;
  if (target || id === undefined) {
    const note = app.note;
    if (!note || app.banner) return;
    if (!(await flushDraft())) return;
    try {
      if (isBlank(shown())) await data.purge(note.id);
      else { await data.trash(note.id); undoable = { id: note.id, pinned: note.pinned }; toast('Note deleted', true); }
    } catch (error) { toast(error.message); return; }
    leaveDetail();
  } else {
    try {
      const pinned = live().find(n => n.id === id)?.pinned;
      await data.trash(id); undoable = { id, pinned }; toast('Note deleted', true);
    } catch (error) { toast(error.message); return; }
  }
  await refresh();
});

export const recover = serial(async () => {
  if (!app.note || app.note.deleted === null) return;
  try { const note = await data.recover(app.note.id); await refresh(); toast('Recovered to ' + folderName(note.folder)); } catch (error) { toast(error.message); return; }
  leaveDetail();
});

export async function undo() {
  app.toast = null;
  if (undoable === null) return;
  const { id, pinned } = undoable;
  undoable = null;
  try {
    await data.recover(id);
    if (pinned) await data.pin(id, true);
    await refresh();
    await choose(id);
    if (app.note?.id === id) { app.loc = { kind: 'all' }; app.query = ''; app.searchIds = null; }
  } catch (error) { toast(error.message); }
}

const purge = serial(async id => {
  try { await data.purge(id); } catch (error) { toast(error.message); return; }
  leaveDetail(); await refresh();
});

const deleteFolder = serial(async id => {
  if (!(await leave())) return;
  try { await data.deleteFolder(id); } catch (error) { toast(error.message); return; }
  app.loc = { kind: 'all' }; await refresh(); showPane('list');
});

export function toast(text, withUndo = false) {
  app.toast = { text, undo: withUndo };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { app.toast = null; undoable = null; }, 4000);
}

// ======== sheets: the new folder form, the note and move menus, and the alerts ========
export const closeSheet = () => { app.sheet = null; };
export const openNewFolder = (name = '') => { app.sheet = { kind: 'folder', name, error: null, busy: false }; };
export const editFolderName = name => { app.sheet = { ...app.sheet, name, error: null }; };
export const openNoteMenu = () => { if (app.note && app.note.deleted === null) app.sheet = { kind: 'actions', id: app.note.id }; };
export const openMoveMenu = () => { app.sheet = { kind: 'move' }; };
export const openAlert = (alert, id) => { app.sheet = { kind: 'alert', alert, id }; };

export function openRowMenu(id) {
  const note = live().find(n => n.id === id);
  if (!note || app.loc.kind === 'deleted') return;
  app.sheet = { kind: 'actions', id: note.id, row: app.note?.id !== note.id };
}

export async function addFolder() {
  const sheet = app.sheet;
  if (sheet?.kind !== 'folder' || sheet.busy || !sheet.name.trim() || sheetError()) return;
  sheet.busy = true;
  try {
    const folder = await data.addFolder(sheet.name);
    closeSheet();
    await refresh();
    await show({ kind: 'folder', id: folder.id });
  } catch (error) {
    if (app.sheet === sheet) { sheet.error = error.message; sheet.busy = false; }
  }
}

export function noteAction(action, id) {
  closeSheet();
  if (action === 'pin') void togglePin();
  else if (action === 'trash') void trash();
  else if (action === 'row-trash') void trash(id);
  else if (action === 'row-pin') {
    const note = live().find(n => n.id === id);
    if (note) data.pin(note.id, !note.pinned).then(refresh).catch(error => toast(error.message));
  } else if (action === 'move-to') void moveTo(id);
  else if (action === 'delete-folder') void deleteFolder(id);
  else if (action === 'forever') void purge(id);
}

// ======== the demo's scripted states (`?demo=1&keys=…`) ========
async function applyKeys(script) {
  for (const token of script.split(',').filter(Boolean)) {
    const i = token.indexOf(':');
    const key = i < 0 ? token : token.slice(0, i);
    const value = i < 0 ? '' : token.slice(i + 1);
    if (key === 'empty') { data.clear(); await refresh(); }
    else if (key === 'loadfail') app.loadFailed = true;
    else if (key === 'view') {
      const folder = app.folders.find(f => f.name === value);
      await show(folder ? { kind: 'folder', id: folder.id } : { kind: value === 'deleted' ? 'deleted' : 'all' });
    } else if (key === 'select') await choose(Number(value));
    else if ((key === 'col' && value === 'sidebar') || key === 'sidebar') app.foldersOpen = true;
    else if (key === 'search') { app.query = value; app.searchIds = await data.search(value); }
    else if (key === 'newnote') await newNote();
    else if (key === 'failed' && app.note) {
      app.draft = shown() + '\nAnd one more line I was typing';
      failNext = true;
      await save();
    } else if (key === 'menu') openMoveMenu();
    else if (key === 'toast' && value === 'deleted') { await choose(2); await trash(); }
    else if (key === 'newfolder') openNewFolder();
    else if (key === 'newfolder-error') openNewFolder('recipes');
    else if (key === 'newfolder-long') openNewFolder('x'.repeat(70));
    else if (key === 'longcontent') { data.addLongContent(); await refresh(); await choose(11); }
    else if (key === 'alert' && value === 'deletefolder' && canDeleteFolder()) openAlert('deleteFolder', app.loc.id);
    else if (key === 'alert' && value === 'forever' && app.note) openAlert('forever', app.note.id);
  }
}

// ======== start ========
export function start() {
  const workspace = element('workspace');
  const stopObserving = observeWorkspaceBreakpointFocus(workspace, {
    breakpoints: [medium, docked],
    onChange() {
      app.wide = medium.matches;
      app.docked = docked.matches;
      closeFolders();
      void tick().then(sizeTitle);
    },
    fallback(previousFocus) {
      if (previousFocus.matches('.ui-workspace-detail-back')) return element('detail-title');
      if (docked.matches) return element('folders-title');
      if (!medium.matches && app.pane === 'note') return element('detail-title');
      return element('folders-open');
    },
  });
  const keys = event => {
    if (event.key === 'Escape' && app.foldersOpen && !app.sheet) toggleFolders();
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && undoable !== null && !app.sheet
      && !event.target.matches('input,textarea')) {
      event.preventDefault();
      void undo();
    }
  };
  const blur = () => { if (app.draft !== null && !app.banner) void save(); };
  document.addEventListener('keydown', keys);
  window.addEventListener('blur', blur);
  window.addEventListener('resize', sizeTitle);
  const timer = setInterval(() => { if (!document.hidden && app.sheet === null) void refresh(); }, 5000);

  void (async () => {
    await refresh();
    const script = params.get('keys');
    if (demo && script) await applyKeys(script);
    else if (app.wide && !params.has('keys')) {
      const first = visible().slice().sort((a, b) => b.edited - a.edited)[0];
      if (first) await choose(first.id);
    }
    window.__ready = true;
  })();

  return () => {
    stopObserving();
    clearInterval(timer);
    document.removeEventListener('keydown', keys);
    window.removeEventListener('blur', blur);
    window.removeEventListener('resize', sizeTitle);
  };
}
