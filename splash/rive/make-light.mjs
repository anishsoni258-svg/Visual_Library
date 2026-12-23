// Makes the light mode project from the dark one. Only colours change: every key, ease and position is copied as it is.
// Run: node make-light.mjs [dark project folder] [light project folder]
// Colours follow the Nine brand page and the light mode section of the Nine guidelines in Figma:
// white screen, brand green and red, darker brand steps for shading, #6E7578 for every line, black logo.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), [FROM, TO] = [process.argv[2] || path.join(HERE, "editable"), process.argv[3] || path.join(HERE, "editable-light")].map(p => path.resolve(p));
const GREEN = "6BC742", GREEN_WICK = "48B928", GREEN_SIDE = "3E9F24", RED = "FF3E3E", RED_WICK = "E32F2F", RED_SIDE = "BF2424", BLACK = "121212", LINE = "6E7578", NAME = "Nine Chart Run Light";
const COLOURS = { // dark colour, with its opacity, to light colour
  FF060809: "FFFFFFFF", FFFFFFFF: `FF${BLACK}`, // screen; logo and the point that draws the first line
  FF12D66B: `FF${GREEN}`, FF0E8E49: `FF${GREEN_WICK}`, FF0B5F32: `FF${GREEN_SIDE}`, FFFF3B30: `FF${RED}`, FFA82922: `FF${RED_WICK}`, FF6F1D19: `FF${RED_SIDE}`, // face, wick, side
  "2B12D66B": `33${GREEN}`, "0012D66B": `00${GREEN}`, "2BFF3B30": `1F${RED}`, "00FF3B30": `00${RED}`, // haze
  CCFFFFFF: `FF${LINE}`, "21FFFFFF": `59${LINE}`, "0DFFFFFF": `26${LINE}`, "8CFFFFFF": `38${LINE}`, "24FFFFFF": `12${LINE}`, "00FFFFFF": `00${LINE}` // opening line, newest close, grid, glow
};
const missing = new Set();
let scene = fs.readFileSync(path.join(FROM, "scene.rml"), "utf8").replace(/colorValue="([0-9A-Fa-f]{6,8})"/g, (all, c) => { const k = c.toUpperCase().padStart(8, "F"); if (!COLOURS[k]) { missing.add(k); return all; } return `colorValue="${COLOURS[k]}"`; });
if (missing.size) { console.error(`No light colour set for: ${[...missing].join(", ")}. Add them to COLOURS.`); process.exit(1); }
scene = scene.replaceAll('name="White N"', 'name="Black N"').replaceAll('name="White wipe"', 'name="Black wipe"').replace(/(<Artboard [^>]*name=")Nine Chart Run"/, `$1${NAME}"`);
fs.mkdirSync(TO, { recursive: true }); fs.writeFileSync(path.join(TO, "scene.rml"), scene);

// the prices are soft white images: same shapes, in the line grey
const files = [...scene.matchAll(/<ImageAsset [^>]*file="([^"]+)"/g)].map(m => m[1]), { chromium } = createRequire(import.meta.url)("playwright"), browser = await chromium.launch(), page = await browser.newPage();
const out = await page.evaluate(async ({ list, ink }) => Promise.all(list.map(async b => { const i = new Image(); i.src = "data:image/png;base64," + b; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = ink; g.fillRect(0, 0, c.width, c.height); return c.toDataURL("image/png").split(",")[1]; })), { list: files.map(f => fs.readFileSync(path.join(FROM, f)).toString("base64")), ink: `#${LINE}` });
await browser.close(); files.forEach((f, i) => { fs.mkdirSync(path.dirname(path.join(TO, f)), { recursive: true }); fs.writeFileSync(path.join(TO, f), Buffer.from(out[i], "base64")); });
if (!fs.existsSync(path.join(TO, "rive.yaml"))) fs.writeFileSync(path.join(TO, "rive.yaml"), `name: ${NAME}\nmain: ${NAME}\n`); // later it also holds the link to the file in Rive
fs.writeFileSync(path.join(TO, ".gitignore"), "build/\n.asset-cache.yaml\n");
console.log(`${NAME}: ${files.length} price images, ${(scene.match(/<KeyFrame(Double|Callback)/g) || []).length} keys copied`);
