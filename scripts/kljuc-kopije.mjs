// npm run kljuc-kopije: vpraša za ključ Supabase (vnos se ne izpiše) in ga shrani za varnostno kopijo.
import { writeFileSync } from "node:fs";
import { DATOTEKA_KLJUCA, veljavenKljuc } from "./kljuc.mjs";

const vhod = process.stdin;
if (!vhod.isTTY) {
  console.error("NAPAKA: zaženi v navadnem terminalu (PowerShell), ključa ni mogoče skrito prebrati.");
  process.exit(1);
}
process.stdout.write("Prilepi ključ (ne bo viden) in pritisni Enter: ");
vhod.setRawMode(true);
vhod.setEncoding("utf8");
let vnos = "";
vhod.on("data", (kos) => {
  for (const z of kos) {
    if (z === "\r" || z === "\n") return shrani();
    if (z === "\u0003") process.exit(1); // Ctrl+C
    if (z === "\b" || z === "\u007f") vnos = vnos.slice(0, -1);
    else if (z > " ") vnos += z;
  }
});

function shrani() {
  vhod.setRawMode(false);
  process.stdout.write("\n");
  if (!veljavenKljuc(vnos)) {
    console.error("NAPAKA: to ni ključ Supabase (začne se s sbp_). Nič ni shranjeno.");
    process.exit(1);
  }
  writeFileSync(DATOTEKA_KLJUCA, `SUPABASE_ACCESS_TOKEN=${vnos}\n`);
  console.log(`Ključ je shranjen v ${DATOTEKA_KLJUCA}. Preizkus: npm run kopija`);
  process.exit(0);
}
