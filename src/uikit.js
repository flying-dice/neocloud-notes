import 'uikit-lit/styles/fleet-base';
import 'uikit-lit/styles/fleet-list';
import 'uikit-lit/styles/fleet-toolbar';
import 'uikit-lit/styles/fleet-workspace';
import 'uikit-lit/styles/fleet-dialog';
import '../node_modules/uikit-lit/dist/foundation/system-fonts.js';
import '../node_modules/uikit-lit/dist/components/templates/window.js';
import '../node_modules/uikit-lit/dist/components/atoms/button.js';
import '../node_modules/uikit-lit/dist/components/atoms/image-view.js';
import '../node_modules/uikit-lit/dist/components/atoms/search-text-field.js';
import '../node_modules/uikit-lit/dist/components/molecules/content-unavailable-view.js';
import { UIImage } from '../node_modules/uikit-lit/dist/foundation/image.js';

// SF Symbols the approved card uses that the kit's open set does not bundle.
const files = import.meta.glob('../node_modules/@phosphor-icons/core/assets/{regular/folder-plus,fill/push-pin-fill}.svg', {
  eager: true, query: '?raw', import: 'default',
});
const icons = {
  'folder.badge.plus': 'regular/folder-plus',
  'pin.fill': 'fill/push-pin-fill',
};
UIImage.registerBundledSvgSymbols(Object.fromEntries(
  Object.entries(icons).map(([name, file]) => [name, files['../node_modules/@phosphor-icons/core/assets/' + file + '.svg']]),
));
