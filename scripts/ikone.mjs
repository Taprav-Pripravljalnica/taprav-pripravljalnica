// Ustvari PNG ikone za PWA iz src/app/icon.svg. Zaženi: node scripts/ikone.mjs
import sharp from "sharp";

const out = [
  ["public/ikona-192.png", 192],
  ["public/ikona-512.png", 512],
  ["src/app/apple-icon.png", 180],
];
for (const [file, size] of out) {
  await sharp("src/app/icon.svg").resize(size, size).png().toFile(file);
  console.log("ustvarjeno:", file);
}
