// Lokalna izvedba podatkovne plasti: SQLite datoteka na računalniku
// (vgrajen modul node:sqlite, brez dodatnih programov).

import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import bcrypt from "bcryptjs";
import { SQLITE_SHEMA } from "./shema";
import { SMETANOVA_OMAKA, TESTNI_UPORABNIKI } from "../testni-podatki";
import { MAKS_NAPACNIH_PRIJAV, ZAKLEP_PRIJAVE_MS, type Podatki } from "../vmesnik";
import type {
  Faza,
  Recept,
  ReceptPovzetek,
  ReceptVerzija,
  ReceptVsebina,
  Uporabnik,
  Vloga,
} from "../tipi";

const BCRYPT_KROGI = 10;

type Vrstica = Record<string, unknown>;

function vUporabnika(v: Vrstica): Uporabnik {
  return {
    id: v.id as string,
    ime: v.ime as string,
    vloga: v.vloga as Vloga,
    aktiven: v.aktiven === 1,
  };
}

export function preveriPin(pin: string) {
  if (!/^\d{4}$/.test(pin)) throw new Error("PIN mora imeti točno 4 števke.");
}

export class LokalniPodatki implements Podatki {
  private db: DatabaseSync;

  /** pot = pot do .db datoteke ali ":memory:" za teste. */
  constructor(pot: string, { testniPodatki = true } = {}) {
    if (pot !== ":memory:") mkdirSync(dirname(pot), { recursive: true });
    this.db = new DatabaseSync(pot);
    this.db.exec(SQLITE_SHEMA);
    if (testniPodatki) this.vnesiTestnePodatkeCeJePrazno();
  }

  private transakcija<T>(fn: () => T): T {
    this.db.exec("begin");
    try {
      const r = fn();
      this.db.exec("commit");
      return r;
    } catch (e) {
      this.db.exec("rollback");
      throw e;
    }
  }

  private vnesiTestnePodatkeCeJePrazno() {
    const { n } = this.db.prepare("select count(*) as n from uporabniki").get() as { n: number };
    if (n > 0) return;
    let jaka: string | null = null;
    for (const u of TESTNI_UPORABNIKI) {
      const id = this.vstaviUporabnika(u.ime, u.vloga, bcrypt.hashSync(u.pin, BCRYPT_KROGI));
      jaka ??= id;
    }
    this.shraniReceptSync(SMETANOVA_OMAKA, jaka);
  }

  // --- Uporabniki -----------------------------------------------------------

  private vstaviUporabnika(ime: string, vloga: Vloga, pinHash: string): string {
    const id = randomUUID();
    this.db
      .prepare(
        "insert into uporabniki (id, ime, pin_hash, vloga, aktiven, ustvarjen) values (?, ?, ?, ?, 1, ?)",
      )
      .run(id, ime, pinHash, vloga, new Date().toISOString());
    return id;
  }

  async seznamUporabnikov() {
    return (this.db.prepare("select * from uporabniki order by ime").all() as Vrstica[]).map(
      vUporabnika,
    );
  }

  async uporabnikPoId(id: string) {
    const v = this.db.prepare("select * from uporabniki where id = ?").get(id) as Vrstica | undefined;
    return v ? vUporabnika(v) : null;
  }

  async uporabnikPoPinu(pin: string) {
    if (!/^\d{4}$/.test(pin)) return null;
    // PIN-i so hashirani, zato primerjamo z vsakim (ekipa je majhna).
    const vrstice = this.db
      .prepare("select * from uporabniki where aktiven = 1")
      .all() as Vrstica[];
    for (const v of vrstice) {
      if (await bcrypt.compare(pin, v.pin_hash as string)) return vUporabnika(v);
    }
    return null;
  }

  async ustvariUporabnika({ ime, vloga, pin }: { ime: string; vloga: Vloga; pin: string }) {
    preveriPin(pin);
    if (!ime.trim()) throw new Error("Ime je obvezno.");
    const hashi = this.db.prepare("select pin_hash from uporabniki").all() as Vrstica[];
    for (const v of hashi) {
      if (await bcrypt.compare(pin, v.pin_hash as string)) {
        throw new Error("Ta PIN že uporablja nekdo drug.");
      }
    }
    const id = this.vstaviUporabnika(ime.trim(), vloga, await bcrypt.hash(pin, BCRYPT_KROGI));
    return (await this.uporabnikPoId(id))!;
  }

  // --- Omejitev poskusov prijave -------------------------------------------

  async prijavaZaklenjenaDo(kljuc: string) {
    const v = this.db
      .prepare("select zaklenjeno_do from prijava_poskusi where kljuc = ?")
      .get(kljuc) as { zaklenjeno_do: string | null } | undefined;
    if (!v?.zaklenjeno_do) return null;
    return new Date(v.zaklenjeno_do).getTime() > Date.now() ? v.zaklenjeno_do : null;
  }

  async zabeleziNapacnoPrijavo(kljuc: string) {
    const v = this.db
      .prepare("select napacni from prijava_poskusi where kljuc = ?")
      .get(kljuc) as { napacni: number } | undefined;
    const napacni = (v?.napacni ?? 0) + 1;
    const zaklep = napacni >= MAKS_NAPACNIH_PRIJAV;
    this.db
      .prepare(
        `insert into prijava_poskusi (kljuc, napacni, zaklenjeno_do) values (?, ?, ?)
         on conflict (kljuc) do update set napacni = excluded.napacni, zaklenjeno_do = excluded.zaklenjeno_do`,
      )
      .run(
        kljuc,
        zaklep ? 0 : napacni,
        zaklep ? new Date(Date.now() + ZAKLEP_PRIJAVE_MS).toISOString() : null,
      );
  }

  async steviloNapacnihPrijav(kljuc: string) {
    const v = this.db
      .prepare("select napacni from prijava_poskusi where kljuc = ?")
      .get(kljuc) as { napacni: number } | undefined;
    return v?.napacni ?? 0;
  }

  async pocistiPoskusePrijave(kljuc: string) {
    this.db.prepare("delete from prijava_poskusi where kljuc = ?").run(kljuc);
  }

  // --- Recepti --------------------------------------------------------------

  async seznamReceptov(): Promise<ReceptPovzetek[]> {
    return (
      this.db
        .prepare("select id, stevilka, ime, kategorija, aktiven from recepti order by stevilka, ime")
        .all() as Vrstica[]
    ).map((v) => ({
      id: v.id as string,
      stevilka: (v.stevilka as number | null) ?? null,
      ime: v.ime as string,
      kategorija: (v.kategorija as string | null) ?? null,
      aktiven: v.aktiven === 1,
    }));
  }

  async receptPoId(id: string): Promise<Recept | null> {
    const r = this.db.prepare("select * from recepti where id = ?").get(id) as Vrstica | undefined;
    if (!r) return null;
    const vse = (tabela: string) =>
      this.db
        .prepare(`select * from ${tabela} where recept_id = ? order by vrstni_red`)
        .all(id) as Vrstica[];
    const kkt = this.db.prepare("select besedilo from koraki_kkt where korak_id = ? order by vrstni_red");

    return {
      id: r.id as string,
      trenutnaVerzija: r.trenutna_verzija as number,
      stevilka: (r.stevilka as number | null) ?? null,
      ime: r.ime as string,
      kategorija: (r.kategorija as string | null) ?? null,
      osnovnaSarzaG: r.osnovna_sarza_g as number,
      izgubePct: r.izgube_pct as number,
      rokUporabeDni: (r.rok_uporabe_dni as number | null) ?? null,
      shranjevanje: (r.shranjevanje as string | null) ?? null,
      alergeni: JSON.parse(r.alergeni as string),
      stdCasPripravaMin: r.std_cas_priprava_min as number,
      stdCasDeloMin: r.std_cas_delo_min as number,
      stdCasPospravljanjeMin: r.std_cas_pospravljanje_min as number,
      aktiven: r.aktiven === 1,
      sestavine: vse("sestavine").map((s) => ({
        kljuc: s.kljuc as string,
        ime: s.ime as string,
        kolicinaG: s.kolicina_g as number,
      })),
      pripomocki: vse("pripomocki").map((p) => p.ime as string),
      kktPredZacetkom: vse("kkt_pred_zacetkom").map((k) => k.besedilo as string),
      embalaza: (
        this.db
          .prepare("select * from embalaza where recept_id = ? order by prioriteta")
          .all(id) as Vrstica[]
      ).map((e) => ({
        kljuc: e.kljuc as string,
        ime: e.ime as string,
        vsebinaG: e.vsebina_g as number,
        kupec: e.kupec as string,
        prioriteta: e.prioriteta as number,
        nalepka: e.nalepka === 1,
      })),
      koraki: vse("koraki").map((k) => ({
        id: k.id as string,
        faza: k.faza as Faza,
        besedilo: k.besedilo as string,
        pogoj: (k.pogoj as string | null) ?? null,
        timerMin: (k.timer_min as number | null) ?? null,
        videoUrl: (k.video_url as string | null) ?? null,
        stdCasMin: (k.std_cas_min as number | null) ?? null,
        kkt: (kkt.all(k.id as string) as Vrstica[]).map((x) => x.besedilo as string),
      })),
    };
  }

  async shraniRecept(vsebina: ReceptVsebina, spremenilId: string | null, id?: string) {
    const rid = this.shraniReceptSync(vsebina, spremenilId, id);
    return (await this.receptPoId(rid))!;
  }

  private shraniReceptSync(v: ReceptVsebina, spremenilId: string | null, id?: string): string {
    if (!v.ime.trim()) throw new Error("Ime recepta je obvezno.");
    if (!(v.osnovnaSarzaG > 0)) throw new Error("Osnovna šarža mora biti večja od 0.");

    return this.transakcija(() => {
      let rid = id;
      let verzija = 1;
      const polja = [
        v.stevilka, v.ime.trim(), v.kategorija, v.osnovnaSarzaG, v.izgubePct, v.rokUporabeDni,
        v.shranjevanje, JSON.stringify(v.alergeni), v.stdCasPripravaMin, v.stdCasDeloMin,
        v.stdCasPospravljanjeMin, v.aktiven ? 1 : 0,
      ] as const;

      if (rid) {
        const obstojec = this.db
          .prepare("select trenutna_verzija from recepti where id = ?")
          .get(rid) as { trenutna_verzija: number } | undefined;
        if (!obstojec) throw new Error("Recept ne obstaja.");
        verzija = obstojec.trenutna_verzija + 1;
        this.db
          .prepare(
            `update recepti set stevilka=?, ime=?, kategorija=?, osnovna_sarza_g=?, izgube_pct=?,
             rok_uporabe_dni=?, shranjevanje=?, alergeni=?, std_cas_priprava_min=?, std_cas_delo_min=?,
             std_cas_pospravljanje_min=?, aktiven=?, trenutna_verzija=? where id=?`,
          )
          .run(...polja, verzija, rid);
        for (const t of ["sestavine", "pripomocki", "kkt_pred_zacetkom", "embalaza", "koraki"]) {
          this.db.prepare(`delete from ${t} where recept_id = ?`).run(rid);
        }
      } else {
        rid = randomUUID();
        this.db
          .prepare(
            `insert into recepti (stevilka, ime, kategorija, osnovna_sarza_g, izgube_pct,
             rok_uporabe_dni, shranjevanje, alergeni, std_cas_priprava_min, std_cas_delo_min,
             std_cas_pospravljanje_min, aktiven, trenutna_verzija, id)
             values (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          )
          .run(...polja, verzija, rid);
      }

      const r = rid;
      v.sestavine.forEach((s, i) =>
        this.db
          .prepare("insert into sestavine (id, recept_id, kljuc, ime, kolicina_g, vrstni_red) values (?,?,?,?,?,?)")
          .run(randomUUID(), r, s.kljuc, s.ime, s.kolicinaG, i),
      );
      v.pripomocki.forEach((p, i) =>
        this.db
          .prepare("insert into pripomocki (id, recept_id, ime, vrstni_red) values (?,?,?,?)")
          .run(randomUUID(), r, p, i),
      );
      v.kktPredZacetkom.forEach((k, i) =>
        this.db
          .prepare("insert into kkt_pred_zacetkom (id, recept_id, besedilo, vrstni_red) values (?,?,?,?)")
          .run(randomUUID(), r, k, i),
      );
      v.embalaza.forEach((e) =>
        this.db
          .prepare(
            "insert into embalaza (id, recept_id, kljuc, ime, vsebina_g, kupec, prioriteta, nalepka) values (?,?,?,?,?,?,?,?)",
          )
          .run(randomUUID(), r, e.kljuc, e.ime, e.vsebinaG, e.kupec, e.prioriteta, e.nalepka ? 1 : 0),
      );
      v.koraki.forEach((k, i) => {
        const kid = randomUUID();
        this.db
          .prepare(
            "insert into koraki (id, recept_id, vrstni_red, faza, besedilo, pogoj, timer_min, video_url, std_cas_min) values (?,?,?,?,?,?,?,?,?)",
          )
          .run(kid, r, i, k.faza, k.besedilo, k.pogoj, k.timerMin, k.videoUrl, k.stdCasMin);
        k.kkt.forEach((b, j) =>
          this.db
            .prepare("insert into koraki_kkt (id, korak_id, besedilo, vrstni_red) values (?,?,?,?)")
            .run(randomUUID(), kid, b, j),
        );
      });

      // Posnetek celotnega recepta za zgodovino (HACCP sledljivost)
      const posnetek: ReceptVsebina = {
        ...v,
        koraki: v.koraki.map((k) => {
          const brezId = { ...k };
          delete brezId.id;
          return brezId;
        }),
      };
      this.db
        .prepare(
          "insert into recept_verzije (id, recept_id, verzija, vsebina, spremenil_id, cas) values (?,?,?,?,?,?)",
        )
        .run(randomUUID(), r, verzija, JSON.stringify(posnetek), spremenilId, new Date().toISOString());
      return r;
    });
  }

  async verzijeRecepta(id: string): Promise<ReceptVerzija[]> {
    return (
      this.db
        .prepare("select * from recept_verzije where recept_id = ? order by verzija desc")
        .all(id) as Vrstica[]
    ).map((v) => ({
      verzija: v.verzija as number,
      vsebina: JSON.parse(v.vsebina as string),
      spremenilId: (v.spremenil_id as string | null) ?? null,
      cas: v.cas as string,
    }));
  }
}
