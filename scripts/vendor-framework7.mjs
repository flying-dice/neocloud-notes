import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const modules = new URL("../node_modules/", import.meta.url);
const vendor = new URL("../app/public/vendor/", import.meta.url);
await mkdir(vendor, { recursive: true });
for (const file of ["framework7-bundle.min.css", "framework7-bundle.min.js", "LICENSE"]) {
  await copyFile(new URL("framework7/" + file, modules), new URL(file, vendor));
}
await copyFile(new URL("framework7-icons/LICENSE", modules), new URL("LICENSE-framework7-icons", vendor));

// NeoCloud bundles carry UTF-8 assets, so embed the icon font in the packaged stylesheet.
const iconCSS = await readFile(new URL("framework7-icons/css/framework7-icons.css", modules), "utf8");
const iconFont = await readFile(new URL("framework7-icons/fonts/Framework7Icons-Regular.woff2", modules));
const fontSource = "src: url('data:font/woff2;base64," + iconFont.toString("base64") + "') format('woff2');";
const assetCSS = iconCSS.replace(/src:[^;]+;/, fontSource);
await writeFile(new URL("framework7-icons.css", vendor), assetCSS);
