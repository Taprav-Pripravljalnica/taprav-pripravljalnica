// Dokaz, da se iz kopije da obnoviti: naloži kopijo v Postgres v pomnilniku (PGlite) z migracijami
// in primerja število vrstic in vsebino. Uporaba: npm run preveri-kopijo [pot.json.gz] [--v-lokalno]
// --v-lokalno: isto naloži v lokalni-podatki/baza (samo če ta mapa še ne obstaja).
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { PGlite } from "@electric-sql/pglite";

const args = process.argv.slice(2);
const vLokalno = args.includes("--v-lokalno");
const pot0 = args.find((a) => !a.startsWith("--"));
const mapaKopij = resolve("lokalni-podatki", "kopije");
const pot = pot0
  ? resolve(pot0)
  : (() => {
      const f = existsSync(mapaKopij) ? readdirSync(mapaKopij).filter((v) => v.endsWith(".json.gz")).sort() : [];
      if (!f.length) throw new Error("Ni kopije; najprej zaženi npm run kopija.");
      return join(mapaKopij, f.at(-1));
    })();
const lokalnaMapa = resolve("lokalni-podatki", "baza");
if (vLokalno && existsSync(lokalnaMapa)) {
  console.error("NAPAKA: lokalni-podatki/baza že obstaja; ne prepisujem (najprej jo sam odstrani ali premakni).");
  process.exit(1);
}

const kopija = JSON.parse(gunzipSync(readFileSync(pot)).toString("utf8"));
const q = (t) => `"${t.replaceAll('"', '""')}"`;
// vsebina ne sme biti odvisna od vrstnega reda ključev ali vrstic
const kanon = (v) => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const urejeno = (vrstice) => vrstice.map(kanon).sort();

/** Naloži kopijo v prazno bazo z migracijami; vrne seznam težav (prazen = ujemanje). */
async function nalozi(db, zapisiMigracije) {
  const težave = [];
  const mapaMig = join(process.cwd(), "supabase", "migrations");
  if (zapisiMigracije) await db.exec("create table if not exists lokalne_migracije (ime text primary key)");
  for (const ime of readdirSync(mapaMig).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(mapaMig, ime), "utf8"));
    if (zapisiMigracije) await db.query("insert into lokalne_migracije (ime) values ($1)", [ime]);
  }

  const vBazi = (await db.query("select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' and table_name <> 'lokalne_migracije'")).rows.map((r) => r.table_name);
  const izKopije = Object.keys(kopija.tabele);
  for (const t of izKopije.filter((t) => !vBazi.includes(t))) težave.push(`Tabela ${t} je v živi bazi, v migracijah je ni.`);
  for (const t of vBazi.filter((t) => !izKopije.includes(t) && !(kopija.izpuscene ?? []).includes(t))) težave.push(`Tabela ${t} je v migracijah, v živi bazi je ni.`);

  const zajeti = izKopije.filter((t) => vBazi.includes(t));
  for (const t of zajeti) {
    const migr = (await db.query("select column_name from information_schema.columns where table_schema='public' and table_name=$1", [t])).rows.map((r) => r.column_name);
    const zivi = kopija.stolpci?.[t] ?? [];
    for (const c of zivi.filter((c) => !migr.includes(c))) težave.push(`Stolpec ${t}.${c} je v živi bazi, v migracijah ga ni.`);
    for (const c of migr.filter((c) => !zivi.includes(c))) težave.push(`Stolpec ${t}.${c} je v migracijah, v živi bazi ga ni.`);
  }

  // tuji ključi se ne preverjajo med vstavljanjem, zato vrstni red tabel ni pomemben
  // migracije same vnesejo nekaj začetnih vrstic; pred nalaganjem se tabele izpraznijo (to je prazna kopija v pomnilniku/novi mapi)
  if (zajeti.length) await db.exec(`truncate ${zajeti.map(q).join(", ")} restart identity cascade`);
  await db.exec("set session_replication_role = replica");
  for (const t of zajeti) {
    const vrstice = kopija.tabele[t];
    if (vrstice.length) await db.query(`insert into ${q(t)} overriding system value select * from json_populate_recordset(null::${q(t)}, $1::json)`, [JSON.stringify(vrstice)]);
  }
  await db.exec("set session_replication_role = origin");

  // zaporedja (identity) naj nadaljujejo za največjo vrednostjo
  const idn = (await db.query("select table_name t, column_name c from information_schema.columns where table_schema='public' and is_identity='YES'")).rows;
  for (const { t, c } of idn) await db.query(`select setval(pg_get_serial_sequence($1, $2), coalesce(max(${q(c)}), 1), max(${q(c)}) is not null) from ${q(t)}`, [`public.${q(t)}`, c]);

  for (const t of zajeti) {
    const n = Number((await db.query(`select count(*) n from ${q(t)}`)).rows[0].n);
    if (n !== kopija.tabele[t].length) {
      težave.push(`Tabela ${t}: v kopiji ${kopija.tabele[t].length} vrstic, po obnovi ${n}.`);
      continue;
    }
    const nazaj = (await db.query(`select coalesce(json_agg(x), '[]'::json) v from ${q(t)} x`)).rows[0].v;
    const a = urejeno(kopija.tabele[t]);
    const b = urejeno(nazaj);
    if (a.some((v, i) => v !== b[i])) težave.push(`Tabela ${t}: vsebina po obnovi se razlikuje od kopije.`);
  }
  return { težave, tabel: zajeti.length, vrstic: zajeti.reduce((s, t) => s + kopija.tabele[t].length, 0) };
}

const pomnilnik = await nalozi(new PGlite(), false).catch((e) => {
  console.error(`NAPAKA: ${e.message}`);
  process.exit(1);
});
pomnilnik.težave.forEach((v) => console.log(`  - ${v}`));
const ujema = pomnilnik.težave.length === 0;
console.log(`${ujema ? "OBNOVA SE UJEMA" : "OBNOVA SE NE UJEMA"}: ${pomnilnik.tabel} tabel, ${pomnilnik.vrstic} vrstic (${pot})`);
if (vLokalno && ujema) {
  mkdirSync(resolve("lokalni-podatki"), { recursive: true });
  const r = await nalozi(new PGlite(lokalnaMapa), true);
  console.log(`Naloženo v lokalni-podatki/baza: ${r.tabel} tabel, ${r.vrstic} vrstic.`);
}
process.exit(ujema ? 0 : 1);
