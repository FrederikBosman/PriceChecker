// Generates the PWA icons ("R" on the accent colour) into public/.
// Run with: npm run icons
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const ACCENT = '#FFD84A';
const INK = '#111111';

/** scale = how much of the canvas the letter fills (smaller for maskable safe zone). */
const svg = (size, { scale = 1, rounded = false } = {}) => {
  const r = rounded ? size * 0.22 : 0;
  const fontSize = size * 0.72 * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${r}" fill="${ACCENT}"/>
  <text x="50%" y="50%" dy="0.35em" text-anchor="middle" font-family="Helvetica, Arial, sans-serif"
    font-weight="800" font-size="${fontSize}" fill="${INK}">R</text>
</svg>`;
};

await mkdir('public/icons', { recursive: true });

const png = (size, opts, out) =>
  sharp(Buffer.from(svg(size, opts)))
    .png()
    .toFile(out);

await png(192, {}, 'public/icons/icon-192.png');
await png(512, {}, 'public/icons/icon-512.png');
await png(512, { scale: 0.75 }, 'public/icons/icon-maskable-512.png');
await png(180, {}, 'public/icons/apple-touch-icon.png');
await writeFile('public/favicon.svg', svg(64, { rounded: true }));

console.log('Icons written to public/');
