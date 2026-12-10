# Notes with Fleet UIKit

The browser implements the approved Notes layout with the same warm selection on folders and notes, grouped note cards, persistent search, and a separate plain-text editor. At 900 px and above, folders, list and detail share the viewport. From 700 through 899 px the list and detail remain visible behind a folders drawer. On smaller windows the list and detail are separate screens and the folders drawer is reached from the list.

Fleet supplies the browser window, controls and icons. Notes supplies its grouped list, editor and data. The browser uses its local platform dialog for modal focus and Escape behavior. The release includes the pinned Fleet module and third-party notices as same-origin UTF-8 assets.

See the [approved iPad baseline](images/approved-os27-ipad.png), the [approved iPhone baseline](images/approved-os27-iphone.png) and [browser acceptance checks](../../tests/features/browse-notes.feature).
