// The notes API, or the offline demo (`?demo=1`, the Swift prototype's sample notes on a fixed clock).
import { isBlank, now, previewOf, titleOf, wordsOf } from './note.js';

// While the window unloads (a reload, leaving the app) it starts no new reads: WebKit reports a read it cancels as a page
// error. Saves still go out. A cancelled unload lets reads resume a moment later.
let unloading = false;
addEventListener('beforeunload', () => { unloading = true; setTimeout(() => { unloading = false; }, 1000); });

export class RemoteStore {
  async call(path, options = {}) {
    if (unloading && !options.method) return new Promise(() => {});
    const response = await fetch(new URL('api/' + path, document.baseURI),
      { ...options, headers: options.body ? { 'content-type': 'application/json' } : undefined });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || 'Notes couldn’t be reached.');
    }
    return response.status === 204 ? null : response.json();
  }
  board() { return this.call('board'); }
  search(q) { return this.call('search?q=' + encodeURIComponent(q)).then(r => r.ids); }
  get(id) { return this.call('notes/' + id); }
  create(folder) { return this.call('notes', { method: 'POST', body: JSON.stringify({ folder }) }); }
  save(id, text) { return this.call('notes/' + id, { method: 'PUT', body: JSON.stringify({ text }) }); }
  pin(id, pinned) { return this.call('notes/' + id + '/pin', { method: 'POST', body: JSON.stringify({ pinned }) }); }
  move(id, folder) { return this.call('notes/' + id + '/move', { method: 'POST', body: JSON.stringify({ folder }) }); }
  trash(id) { return this.call('notes/' + id + '/trash', { method: 'POST' }); }
  recover(id) { return this.call('notes/' + id + '/recover', { method: 'POST' }); }
  purge(id) { return this.call('notes/' + id, { method: 'DELETE' }); }
  addFolder(name) { return this.call('folders', { method: 'POST', body: JSON.stringify({ name }) }); }
  deleteFolder(id) { return this.call('folders/' + id, { method: 'DELETE' }); }
}

export const DEMO_CLOCK = Date.UTC(2026, 5, 9, 10, 30);
const at = (y, m, d, h = 9, mi = 0) => Date.UTC(y, m - 1, d, h, mi);
const longFolderName = 'Quarterly-planning-roadmap-reviews-and-retrospectives-2026-1';
const longFirst = 'ThisIsOneVeryLongFirstLineWithNoSpacesInItAtAllSoItRunsFarPastTheEdgeOfAnyPhoneScreenAndHasToBeCutShortInTheListRowButShownWholeInTheNote';
const longLink = 'https://example.com/projects/quarterly-planning/roadmap/reviews?owner=sam&from=2026-04-01&to=2026-06-30&view=timeline&include=retrospectives';
const longToken = 'a3f9c2e1b7d84056a3f9c2e1b7d84056a3f9c2e1b7d84056a3f9c2e1b7d84056a3f9c2e1b7d84056';

export class DemoStore {
  constructor() {
    this.folders = [{ id: 1, name: 'Notes' }, { id: 2, name: 'Work' }, { id: 3, name: 'Recipes' }];
    const n = (id, folder, text, edited, extra = {}) => ({ id, folder, text, pinned: false, edited, deleted: null, ...extra });
    this.notes = [
      n(1, 1, 'Groceries\nOat milk, eggs, spinach, lemons\n\n- Sourdough from the market\n- Coffee beans (the dark roast)\n- Candles for Sunday', at(2026, 6, 9, 9, 41), { pinned: true }),
      n(2, 1, 'Trip to Lisbon\nFlights Thursday 18:40, hotel near Alfama\n\nPack: adapter, walking shoes, the good camera.\nBook the tram 28 early, it gets crowded after ten.', at(2026, 6, 8, 20, 5)),
      n(3, 2, 'Standup notes\nBlocked on the API review until Wednesday\n\n- Ship the export fix\n- Ask Priya about the rollout window', at(2026, 6, 9, 8, 15), { pinned: true }),
      n(4, 3, 'Sourdough starter\nFeed twice a day at 1:1:1 until it doubles in four hours.\n\nDiscard half before each feed.', at(2026, 6, 6, 18, 30)),
      n(5, 2, 'Quarterly goals\nFewer meetings, longer focus blocks\n\n1. Finish the migration\n2. Write the onboarding guide\n3. Mentor two people', at(2026, 5, 28, 14, 0)),
      n(6, 1, 'Book list\nThe Overstory, Piranesi, The Dispossessed', at(2026, 4, 2, 21, 10)),
      n(7, 1, 'Gift ideas for Sam\nA field notebook, good pencils, the print from the market', at(2025, 12, 3, 19, 0)),
      n(8, 3, 'Pancakes\nOne cup flour, one egg, one cup milk, a pinch of salt.', at(2026, 6, 9, 7, 50)),
      n(9, 1, 'Old shopping list\nBatteries, string, tape', at(2026, 6, 3, 12, 0), { deleted: at(2026, 6, 4, 9, 0) }),
      n(10, 2, 'Draft email to the landlord\nHi, the boiler has been making a noise since Monday.', at(2026, 5, 18, 16, 20), { deleted: at(2026, 5, 20, 9, 0) }),
    ];
    this.next = 100;
  }
  clear() { this.notes = []; }
  addLongContent() {
    if (this.folders.some(f => f.id === 4)) return;
    this.folders.push({ id: 4, name: longFolderName });
    this.notes.push({ id: 11, folder: 4, text: longFirst + '\n' + longLink + '\n\nThe plan is in the link above. Keep this token somewhere safe:\n' + longToken + '\n\nNothing else changes until the review.', pinned: false, edited: at(2026, 6, 9, 10, 5), deleted: null });
    this.notes.push({ id: 12, folder: 4, text: 'Short note\nIn the folder with the long name', pinned: false, edited: at(2026, 6, 9, 9, 55), deleted: null });
  }
  find(id) { const n = this.notes.find(x => x.id === id); if (!n) throw new Error('There is no such note.'); return n; }
  async board() {
    return {
      folders: this.folders.map(f => ({ ...f })),
      notes: this.notes.filter(n => !isBlank(n.text)).map(n => ({ id: n.id, folder: n.folder, title: titleOf(n.text), preview: previewOf(n.text), pinned: n.pinned, edited: n.edited, deleted: n.deleted })),
    };
  }
  async search(q) { const w = wordsOf(q); return this.notes.filter(n => n.deleted === null && w.length && w.every(x => n.text.toLowerCase().includes(x))).map(n => n.id); }
  async get(id) { return { ...this.find(id) }; }
  async create(folder) { const f = this.folders.find(x => x.id === folder) || this.folders[0]; const n = { id: ++this.next, folder: f.id, text: '', pinned: false, edited: now(), deleted: null }; this.notes.push(n); return { ...n }; }
  async save(id, text) { const n = this.find(id); if (n.text !== text) { n.text = text; n.edited = now(); } return { ...n }; }
  async pin(id, pinned) { const n = this.find(id); n.pinned = pinned; return { ...n }; }
  async move(id, folder) { const n = this.find(id); n.folder = folder; return { ...n }; }
  async trash(id) { const n = this.find(id); if (isBlank(n.text)) { this.notes = this.notes.filter(x => x !== n); return null; } n.deleted = now(); n.pinned = false; return { ...n }; }
  async recover(id) { const n = this.find(id); n.deleted = null; if (!this.folders.some(f => f.id === n.folder)) n.folder = this.folders[0].id; return { ...n }; }
  async purge(id) { this.notes = this.notes.filter(n => n.id !== id); return null; }
  async addFolder(name) { const f = { id: ++this.next, name: name.trim() }; this.folders.push(f); return f; }
  async deleteFolder(id) {
    for (const n of this.notes) if (n.folder === id && n.deleted === null) { n.deleted = now(); n.pinned = false; }
    this.notes = this.notes.filter(n => !(n.folder === id && n.deleted !== null && isBlank(n.text)));
    this.folders = this.folders.filter(f => f.id !== id);
    return null;
  }
}
