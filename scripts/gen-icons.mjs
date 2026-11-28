// Renders the PWA icons from an inline SVG. Run with: npm run icons
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const out = fileURLToPath(new URL("../public/icons/", import.meta.url));
const GREEN = "#0b7a52";

const dumbbell = (scale) =>
  `<g transform="translate(256 256) scale(${scale}) translate(-256 -256)" fill="#fff">
    <rect x="150" y="238" width="212" height="36" rx="10"/>
    <rect x="122" y="166" width="52" height="180" rx="20"/>
    <rect x="338" y="166" width="52" height="180" rx="20"/>
    <rect x="78" y="200" width="40" height="112" rx="16"/>
    <rect x="394" y="200" width="40" height="112" rx="16"/>
  </g>`;

const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${body}</svg>`);

const rounded = svg(`<rect width="512" height="512" rx="112" fill="${GREEN}"/>${dumbbell(1)}`);
const square = svg(`<rect width="512" height="512" fill="${GREEN}"/>${dumbbell(0.82)}`);
const badge = svg(dumbbell(1.2)); // white on transparent, for the Android status bar

await mkdir(out, { recursive: true });
for (const [name, source, size] of [
  ["icon-192.png", rounded, 192],
  ["icon-512.png", rounded, 512],
  ["maskable-512.png", square, 512],
  ["apple-touch-icon.png", square, 180],
  ["badge.png", badge, 96],
]) {
  await sharp(source).resize(size, size).png().toFile(out + name);
}
console.log("Icons written to public/icons");
