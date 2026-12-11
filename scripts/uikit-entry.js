import '../node_modules/uikit-lit/dist/foundation/system-fonts.js';
import '../node_modules/uikit-lit/dist/components/templates/window.js';
import '../node_modules/uikit-lit/dist/components/atoms/button.js';
import '../node_modules/uikit-lit/dist/components/atoms/image-view.js';
import '../node_modules/uikit-lit/dist/components/atoms/search-text-field.js';
import 'uikit-lit/styles/fleet-toolbar';
import 'uikit-lit/styles/fleet-workspace';
import 'uikit-lit/styles/fleet-list';
import 'uikit-lit/styles/fleet-dialog';
import { UIImage } from '../node_modules/uikit-lit/dist/foundation/image.js';
export { observeWorkspaceBreakpointFocus } from 'uikit-lit/foundation';

const files = import.meta.glob('../node_modules/@phosphor-icons/core/assets/regular/{folder,folder-plus,magnifying-glass,note-pencil,push-pin,sidebar,squares-four,trash,tray,warning}.svg', {
  eager: true, query: '?raw', import: 'default',
});
const icons = {
  'folder': 'folder', 'folder.badge.plus': 'folder-plus', 'magnifyingglass': 'magnifying-glass',
  'square.and.pencil': 'note-pencil', 'pin.fill': 'push-pin', 'sidebar.left': 'sidebar',
  'doc.plaintext': 'squares-four', 'trash': 'trash', 'tray': 'tray', 'exclamationmark.triangle': 'warning',
};
UIImage.registerBundledSvgSymbols(Object.fromEntries(
  Object.entries(icons).map(([name, file]) => [name, files['../node_modules/@phosphor-icons/core/assets/regular/' + file + '.svg']]),
));
