// Ustvari PNG ikone za PWA iz enega SVG-ja. Zaženi: node scripts/ikone.mjs
import sharp from "sharp";

const svg = (padding) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${padding ? 0 : 96}" fill="#14532d"/>
  <text x="256" y="${padding ? 300 : 320}" font-family="Arial, Helvetica, sans-serif" font-weight="700"
        font-size="${padding ? 170 : 220}" fill="#ffffff" text-anchor="middle">TP</text>
</svg>`;

const out = [
  ["public/ikona-192.png", 192, false],
  ["public/ikona-512.png", 512, false],
  ["public/ikona-maskable-512.png", 512, true],
  ["src/app/apple-icon.png", 180, true],
];
for (const [file, size, maskable] of out) {
  await sharp(Buffer.from(svg(maskable))).resize(size, size).png().toFile(file);
  console.log("ustvarjeno:", file);
}
