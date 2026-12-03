---
type: design
---

# Notes browser alignment for OS 27

These captures compare the original v1.6.1 release and the release candidate with the [approved iPhone and iPad designs](https://github.com/flying-dice/neocloud-apps/blob/bfb6c0c06ed44d9dfe0c6b226ed6769508f802b2/design/2026-12-03-migration-review/02-notes.png). [Product owner approval](https://flying-dice.atlassian.net/browse/NEOC-580)

| Viewport | Approved SwiftUI | Released app | Release candidate | Remaining pixel changes |
| --- | --- | --- | --- | --- |
| iPhone, 402 × 815 CSS px at 3× | [SwiftUI](images/approved-os27-iphone.png) | [v1.6.1](images/os27-web-v1.6.1-iphone.png) | [Candidate](images/os27-web-rc-iphone.png) | [Diff](images/os27-web-diff-iphone.png) |
| iPad, 1032 × 1352 CSS px at 2× | [SwiftUI](images/approved-os27-ipad.png) | [v1.6.1](images/os27-web-v1.6.1-ipad.png) | [Candidate](images/os27-web-rc-ipad.png) | [Diff](images/os27-web-diff-ipad.png) |

The approved iPhone status area occupies 59 points and the approved iPad status area occupies 24 points. The comparison removes those OS-only rows from the SwiftUI references to match the browser content size. Both web builds ran in Chromium on scratch NeoCloud using the same six visible notes, three folders, and fixed time from the approved screens. On iPad the featured note was open. The browser captures contain only the app viewport. The diffs mark pixels where the largest RGB channel change exceeds 24. The candidate aligns the panel widths, persistent search, grouped notes, selected-row tint, folder hierarchy, footer actions and detail header. Remaining differences include native material and shadow, system typography and icons, bottom safe-area behavior and the browser scroll surface.

The installed app uses Framework7's [Navbar](https://framework7.io/docs/navbar), [Searchbar](https://framework7.io/docs/searchbar), [List View](https://framework7.io/docs/list-view), [Toolbar](https://framework7.io/docs/toolbar-tabbar) and anchored or compact note actions. Layout adjustments are scoped to the approved panes, headers and rows. The release bundles exact Framework7 and icon versions. Its build puts the WOFF2 in a CSS data URL because NeoCloud bundles serve UTF-8 assets.

## Verification

Across the compared viewport, the share of pixels above the diff threshold was 7.8% for the released iPhone build and 7.2% for the candidate. The corresponding iPad numbers were 8.2% and 4.6%. Pixel differences do not measure functional behavior.

A fresh scratch NeoCloud node passed the browser checks for compose and autosave, pinning, moving, cross-folder search, delete and recover, and retrying a refused save without losing the draft. The API checks covered agent creation, listing, reading and append, the refusal of agent deletes, the note length limit, folder creation and deletion, and permanent deletion of a deleted note. A failed-save check caught a hidden banner caused by a reused Framework7 component node. The candidate keeps the error, timestamp, limit and editor nodes distinct so the banner stays visible and the draft remains accessible.

Full comparison in Safari on physical devices and a VoiceOver pass remain unverified. Native glass, typography, icon silhouettes and safe-area spacing also differ from the Chromium capture.

## Related

- [Product requirements](../index.md)
- [Browse notes](../stories/001-browse-notes.md)
- [Find a note](../stories/003-find-a-note.md)
- [Recover from a failure](../stories/009-recover-from-a-failure.md)
