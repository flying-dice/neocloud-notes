# Notes browser acceptance

The suite loads the built Notes app (the Svelte and Vite build in app/public) at /apps/notes/ in a clean, touch-enabled
Chromium or WebKit context. It checks the Fleet UIKit components, grouped notes,
pane navigation in light and dark, compact cross-folder search, autosave,
long content, pinning, moving, deletion and recovery, and failed saves and loads.
The fixture implements the private Notes HTTP contract in memory so the suite can
control failures and use a fixed clock. The NeoCloud runtime and its database
are outside this browser suite.

```sh
npm ci
npm run build
python -m pip install -r tests/browser/requirements.txt
python -m playwright install chromium webkit
python tests/browser/check_notes.py --browser chromium
python tests/browser/check_notes.py --browser webkit
```

Use Python 3.11 or later. On a fresh Ubuntu 24.04 host, add --with-deps when
installing the browsers. Pass --public-dir PATH to check an already assembled
app, --browser-executable PATH to select an installed browser, or
--screenshots PATH for PNG captures of each viewport and the retained draft.
