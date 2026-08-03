/**
 * Generates pwa-192.png and pwa-512.png for the DeepDive PWA
 * using the official three-chevron logo on a dark purple rounded-rect background.
 *
 * Run: node scripts/generate-icons.js
 */
const sharp = require("sharp");
const path = require("path");

const sizes = [192, 512];

function makeSVG(size) {
  const r = Math.round(size * 0.22); // corner radius ≈ 22% (iOS/Android style)
  const pad = Math.round(size * 0.14);
  const w = size - pad * 2;

  // Three chevron points scaled to the icon canvas
  // Original viewBox logic: 3 chevrons across width w, height split into 3 rows
  const rowH = w / 2.8;
  const ox = pad;
  const y1 = pad + rowH * 0.2;
  const y2 = pad + rowH * 1.0;
  const y3 = pad + rowH * 1.85;
  const mid = size / 2;
  const sw = Math.round(size * 0.072); // stroke-width

  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="${size}" y2="${size}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#4c1d95"/>
      <stop offset="55%" stop-color="#3730a3"/>
      <stop offset="100%" stop-color="#1e3a8a"/>
    </linearGradient>
    <linearGradient id="chevron" x1="${ox}" y1="${y1}" x2="${size - ox}" y2="${y3 + rowH * 0.6}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#c4b5fd"/>
    </linearGradient>
  </defs>

  <!-- Background -->
  <rect width="${size}" height="${size}" rx="${r}" fill="url(#bg)"/>

  <!-- Chevron 1 — full opacity -->
  <polyline
    points="${ox},${y1} ${mid},${y1 + rowH * 0.78} ${size - ox},${y1}"
    stroke="url(#chevron)" stroke-width="${sw}"
    stroke-linecap="round" stroke-linejoin="round" fill="none"/>

  <!-- Chevron 2 — 72% -->
  <polyline
    points="${ox},${y2} ${mid},${y2 + rowH * 0.78} ${size - ox},${y2}"
    stroke="url(#chevron)" stroke-width="${sw}"
    stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.72"/>

  <!-- Chevron 3 — 44% -->
  <polyline
    points="${ox},${y3} ${mid},${y3 + rowH * 0.78} ${size - ox},${y3}"
    stroke="url(#chevron)" stroke-width="${sw}"
    stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.44"/>
</svg>`;
}

(async () => {
  for (const size of sizes) {
    const svg = Buffer.from(makeSVG(size));
    const outPath = path.join(__dirname, `../public/pwa-${size}.png`);
    await sharp(svg).png().toFile(outPath);
    console.log(`✓ Generated ${outPath}`);
  }

  // Also generate favicon.ico (32×32 PNG used as .ico placeholder)
  const faviconSvg = Buffer.from(makeSVG(32));
  const faviconPath = path.join(__dirname, "../public/favicon.ico");
  await sharp(faviconSvg).png().toFile(faviconPath);
  console.log(`✓ Generated ${faviconPath}`);

  console.log("Done.");
})();
