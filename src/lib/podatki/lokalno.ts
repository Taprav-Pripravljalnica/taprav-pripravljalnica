// Lokalna baza: Postgres v istem procesu (PGlite) z istimi migracijami kot Supabase.
// Na spletu se ta datoteka ne naloži (PODATKI=supabase).

import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import type { SqlOdjemalec } from "./postgres";

export function pgliteOdjemalec(db: PGlite | Transaction): SqlOdjemalec {
  return {
    q: async (sql, params = []) => (await db.query(sql, params)).rows as never,
    transakcija: async (fn) => ("transaction" in db ? db.transaction((tx) => fn(pgliteOdjemalec(tx))) : fn(pgliteOdjemalec(db))),
  };
}

/** Zažene migracije iz supabase/migrations, ki jih ta baza še nima. */
export async function zazeniMigracije(db: PGlite) {
  await db.exec("create table if not exists lokalne_migracije (ime text primary key)");
  const zagnane = new Set((await db.query<{ ime: string }>("select ime from lokalne_migracije")).rows.map((v) => v.ime));
  const mapa = join(process.cwd(), "supabase", "migrations");
  for (const ime of readdirSync(mapa).filter((f) => f.endsWith(".sql")).sort()) {
    if (zagnane.has(ime)) continue;
    const sql = readFileSync(join(mapa, ime), "utf8");
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query("insert into lokalne_migracije (ime) values ($1)", [ime]);
    });
  }
}

// Ob spremembi kode razvojni strežnik modul naloži znova; mapo baze sme imeti odprto samo ena povezava.
// shortcut: isti mapi ne smeta služiti dva strežnika hkrati; za drugega nastavi svojo LOKALNA_BAZA.
const odprte = globalThis as typeof globalThis & { lokalneBaze?: Map<string, PGlite> };

/** `pot` = mapa baze ali ":memory:" (testi). */
export async function lokalniOdjemalec(pot: string): Promise<SqlOdjemalec> {
  let db: PGlite | undefined;
  if (pot === ":memory:") db = new PGlite();
  else {
    odprte.lokalneBaze ??= new Map();
    db = odprte.lokalneBaze.get(pot);
    if (!db) {
      mkdirSync(pot, { recursive: true });
      odprte.lokalneBaze.set(pot, (db = new PGlite(pot)));
    }
  }
  await zazeniMigracije(db);
  return pgliteOdjemalec(db);
}
