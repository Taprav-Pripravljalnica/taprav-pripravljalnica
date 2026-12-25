// Varnostna kopija žive baze (samo branje) v lokalni-podatki/kopije/<datum>.json.gz.
// Uporaba: npm run kopija [mapa]. Brez novih paketov; ključ za ta projekt shrani `npm run kljuc-kopije` (brez njega velja prijava v Supabase CLI).
import { spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { preberiKljuc } from "./kljuc.mjs";

const IME_PROJEKTA = "pripravljalnica";
const IZPUSTI = new Set(["prijava_poskusi"]);
const mapa = resolve(process.argv[2] ?? join("lokalni-podatki", "kopije"));
const delovna = join(tmpdir(), `kopija-${process.pid}`);
let oznaka = "";
// Ključ iz datoteke prevlada nad shranjeno prijavo CLI (CLI ga bere iz okolja).
const kljuc = preberiKljuc();
if (kljuc) process.env.SUPABASE_ACCESS_TOKEN = kljuc;

function konec(sporocilo) {
  console.error(`NAPAKA: ${sporocilo}`);
  rmSync(delovna, { recursive: true, force: true });
  process.exit(1);
}
const skrij = (b) => [oznaka, kljuc, process.env.SUPABASE_ACCESS_TOKEN].reduce((s, x) => (x ? s.split(x).join("***") : s), String(b));

/** Požene Supabase CLI; stdout gre v datoteko (dolg odgovor se ne odreže), stderr se ob napaki izpiše brez oznake. */
function cli(args, izhod) {
  const fd = openSync(izhod, "w");
  // en niz z narekovaji: Node ne dovoli args skupaj z shell, shell pa je na Windows za npx potreben
  const ukaz = ["npx", "--yes", "supabase@2", ...args].map((a) => (/[\s]/.test(a) ? `"${a}"` : a)).join(" ");
  const r = spawnSync(ukaz, { stdio: ["ignore", fd, "pipe"], shell: true, encoding: "utf8", maxBuffer: 1 << 26 });
  closeSync(fd);
  return { koda: r.status, napaka: skrij(r.stderr ?? "").split("\n").filter((v) => v && !/new version|recommend updating|Initialising/.test(v)).join("\n") };
}

mkdirSync(delovna, { recursive: true });

// 1. oznaka projekta
const sezn = join(delovna, "projekti.json");
const r1 = cli(["projects", "list", "-o", "json"], sezn);
let projekti;
try {
  projekti = JSON.parse(readFileSync(sezn, "utf8"));
} catch {
  konec(`Ključ za Supabase manjka ali ne deluje. Zaženi: npm run kljuc-kopije\n${r1.napaka}`);
}
const projekt = projekti.find((p) => p.name === IME_PROJEKTA);
if (!projekt) konec(`Projekt z imenom »${IME_PROJEKTA}« ni najden v tvojem Supabase računu (ključ ali prijava je od drugega računa). Zaženi: npm run kljuc-kopije`);
oznaka = projekt.ref ?? projekt.id;

/** Požene en select in vrne vrstice. */
function poizvedba(sql, ime) {
  const dat = join(delovna, `${ime}.sql`);
  const izh = join(delovna, `${ime}.json`);
  writeFileSync(dat, sql);
  const r = cli(["db", "query", "--linked", "--project-ref", oznaka, "-o", "json", "--file", dat], izh);
  if (r.koda !== 0) konec(`Poizvedba ni uspela.\n${r.napaka}`);
  const o = JSON.parse(readFileSync(izh, "utf8"));
  return Array.isArray(o) ? o : o.rows;
}

// 2. seznam tabel (iz baze)
const tabele = poizvedba(
  "select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1",
  "tabele",
).map((v) => v.table_name).filter((t) => !IZPUSTI.has(t));
if (tabele.length === 0) konec("V shemi public ni najdena nobena tabela.");

// 3. vse v enem select stavku = posnetek enega trenutka
const q = (t) => `"${t.replaceAll('"', '""')}"`;
const sql = `select json_build_object(
  'tabele_zdaj', (select json_agg(table_name order by table_name) from information_schema.tables where table_schema='public' and table_type='BASE TABLE'),
  'stolpci', (select json_agg(json_build_object('t', table_name, 'c', column_name) order by table_name, ordinal_position) from information_schema.columns where table_schema='public'),
  'stevila', json_build_object(${tabele.map((t) => `'${t}', (select count(*) from ${q(t)})`).join(", ")}),
  'vrstice', json_build_object(${tabele.map((t) => `'${t}', coalesce((select json_agg(x) from ${q(t)} x), '[]'::json)`).join(", ")})
) as kopija`;
const [{ kopija: k }] = poizvedba(sql, "kopija");
const zdaj = new Set(k.tabele_zdaj);
if (tabele.some((t) => !zdaj.has(t)) || [...zdaj].some((t) => !IZPUSTI.has(t) && !tabele.includes(t)))
  konec("Med branjem se je spremenil seznam tabel; poskusi znova.");

const zapis = {
  ustvarjeno: new Date().toISOString(),
  tabele: Object.fromEntries(tabele.map((t) => [t, k.vrstice[t]])),
  stolpci: Object.fromEntries(tabele.map((t) => [t, k.stolpci.filter((s) => s.t === t).map((s) => s.c)])),
  izpuscene: [...IZPUSTI],
};
const vsehVrstic = tabele.reduce((s, t) => s + zapis.tabele[t].length, 0);
if (vsehVrstic === 0) konec("Kopija je prazna.");

// 4. začasna datoteka → preverjanje → preimenovanje
const d = new Date();
const p = (n) => String(n).padStart(2, "0");
const ime = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}.json.gz`;
mkdirSync(mapa, { recursive: true });
const koncna = join(mapa, ime);
if (existsSync(koncna)) konec(`Kopija ${ime} že obstaja (ne prepisujem).`);
const zacasna = `${koncna}.tmp`;
writeFileSync(zacasna, gzipSync(JSON.stringify(zapis)));
try {
  const nazaj = JSON.parse(gunzipSync(readFileSync(zacasna)).toString("utf8"));
  for (const t of tabele) {
    if (nazaj.tabele[t]?.length !== Number(k.stevila[t])) throw new Error(`tabela ${t}: ${nazaj.tabele[t]?.length} vrstic, v bazi ${k.stevila[t]}`);
  }
} catch (e) {
  rmSync(zacasna, { force: true });
  konec(`Preverjanje kopije ni uspelo (${e.message}).`);
}
renameSync(zacasna, koncna);
rmSync(delovna, { recursive: true, force: true });
console.log(`Kopija: ${tabele.length} tabel, ${vsehVrstic} vrstic, ${(statSync(koncna).size / 1024).toFixed(0)} KB, ${koncna}`);
