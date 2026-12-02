# Notes compared with Apple's Notes (iPadOS 26, iPad Pro 11", landscape)

Compared at the same size (1194 × 834 pt) and state: all notes, a note open. Status after v1.5.0.

## Surfaces and colour

| # | Apple's Notes | Ours before | Status |
| --- | --- | --- | --- |
| 1 | List column is white | Framework7's grouped grey (#f2f2f7) | fixed: white (black in dark) |
| 2 | Note is white | grey | fixed |
| 3 | Rows sit on the white, hairlines from the text to the edge | white rounded cards per date group | fixed |
| 4 | Selected note: solid yellow rounded rect, white text on every line | 16% yellow tint, black text, card-shaped | fixed (#dcb03c) |
| 5 | Note text dark grey | black | fixed |
| 6 | Faint hairline between two white columns | grey on grey | fixed |

## Sidebar

| # | Apple's Notes | Ours before | Status |
| --- | --- | --- | --- |
| 7 | All, folders and Recently Deleted are one continuous list | three groups with gaps | fixed |
| 8 | "All" uses a folder icon | a document icon | fixed |
| 9 | Larger, thinner folder outlines (~28 pt) | 22 px | fixed (27 px; Framework7's stroke is a little heavier) |
| 10 | Rows ~42 pt | ~50 pt | fixed |
| 11 | Grey section header ("iCloud") with a collapse chevron | "Folders", no chevron | open: there is one store, nothing to collapse |
| 12 | "Edit" capsule left; New Folder and sidebar buttons as separate circles | no Edit; one capsule | open: no folder edit mode; Framework7 groups bar buttons into one capsule |
| 13 | No version footer | "Notes vX" | fixed: removed |

## List

| # | Apple's Notes | Ours before | Status |
| --- | --- | --- | --- |
| 14 | Title left with the count under it ("58 Notes") | title only; count at the foot | fixed |
| 15 | "•••" in the header; compose in the note's toolbar | compose in the header | fixed: compose in the note's toolbar (and the empty note's); in one column it stays in the list |
| 16 | No search field showing; search is a magnifier | always-visible search field | fixed: magnifier expands the search |
| 17 | Group headings ~22 pt, left of the row text | 20 px, aligned with the text | fixed |
| 18 | Dates grey like the preview | black | fixed |
| 19 | Pinned notes marked by the "Pinned" heading only | also a pin on each row | fixed |

## Note

| # | Apple's Notes | Ours before | Status |
| --- | --- | --- | --- |
| 20 | First line styled as a large bold title (~28 pt) | same as the body | fixed: the first line is a title field, the rest the body, saved as one text |
| 21 | 17 pt body, 26 pt lines, ~38 pt margins | 14 px, tight, 16 px margins | fixed |
| 22 | No "Edited …" line | centred "Edited …" | fixed: shown only for deleted notes |
| 23 | Toolbar: expand, compose, Aa / checklist / table, markup, share, more, search | move, pin, delete | partly: compose added; formatting, checklists, tables, markup and share aren't features here |

## Layout and motion

| # | Apple's Notes | Ours before | Status |
| --- | --- | --- | --- |
| 24 | Sidebar 280 · list 340 · note the rest | 300 · 360 · the rest | fixed |
| 25 | Changing note swaps the content | the note slid in | fixed: no slide beside the list; one column still pushes |
