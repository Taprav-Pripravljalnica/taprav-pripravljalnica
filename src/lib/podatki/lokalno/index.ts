// Lokalna izvedba podatkovne plasti: SQLite datoteka na računalniku
// (vgrajen modul node:sqlite, brez dodatnih programov).

import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import bcrypt from "bcryptjs";
import { SQLITE_DOPOLNITVE, SQLITE_INDEKSI, SQLITE_SHEMA } from "./shema";
import {
  MAKS_NAPACNIH_PRIJAV,
  ZAKLEP_PRIJAVE_MS,
  type IzracunIzvedbe,
  type NovaIzvedba,
  type Podatki,
} from "../vmesnik";
import type {
  Jezik,
  FilterRezultatov,
  IzvedbaZaRezultate,
  FiksnaNaloga,
  NovaFiksnaNaloga,
  PodatkiSurovine,
  Surovina,
  NovaPlanNaloga,
  PlanNaloga,
  SpremembaNaloge,
  Faza,
  IzvedbaPodatki,
  Odpis,
  OdpisPrikaz,
  ShranjenDogodek,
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
    jezik: ((v.jezik as Jezik) ?? "sl") as Jezik,
  };
}

export function preveriPin(pin: string) {
  if (!/^\d{4}$/.test(pin)) throw new Error("PIN mora imeti točno 4 števke.");
}

export class LokalniPodatki implements Podatki {
  private db: DatabaseSync;

  /** pot = pot do .db datoteke ali ":memory:" za teste. */
  constructor(pot: string) {
    if (pot !== ":memory:") mkdirSync(dirname(pot), { recursive: true });
    this.db = new DatabaseSync(pot);
    this.db.exec(SQLITE_SHEMA);
    for (const [tabela, stolpec, definicija] of SQLITE_DOPOLNITVE) {
      const stolpci = this.db.prepare(`pragma table_info(${tabela})`).all() as { name: string }[];
      if (!stolpci.some((x) => x.name === stolpec)) {
        this.db.exec(`alter table ${tabela} add column ${stolpec} ${definicija}`);
      }
    }
    this.db.exec(SQLITE_INDEKSI);
    this.povezisestavineSSurovinami();
  }

  /** Starejše sestavine (brez surovine) poveže s šifrantom po imenu. */
  private povezisestavineSSurovinami() {
    const brez = this.db.prepare("select id, ime from sestavine where surovina_id is null").all() as Vrstica[];
    if (!brez.length) return;
    this.transakcija(() => {
      for (const s of brez) {
        const id = this.surovinaPoImenu(s.ime as string)?.id ?? this.vstaviSurovino({ ime: s.ime as string });
        this.db.prepare("update sestavine set surovina_id = ? where id = ?").run(id, s.id as string);
      }
    });
  }

  private surovinaPoImenu(ime: string) {
    const kljuc = ime.trim().toLocaleLowerCase("sl");
    return (this.db.prepare("select * from surovine").all() as Vrstica[])
      .map(vSurovino)
      .find((x) => x.ime.toLocaleLowerCase("sl") === kljuc);
  }

  private vstaviSurovino(v: Partial<PodatkiSurovine> & { ime: string }): string {
    const id = randomUUID();
    this.db
      .prepare(
        `insert into surovine (id, ime, enota, kategorija, alergeni, opomba, prevodi, aktivna, ustvarjeno)
         values (?,?,?,?,?,?,?,1,?)`,
      )
      .run(
        id, v.ime.trim(), v.enota ?? "g", v.kategorija ?? null, JSON.stringify(v.alergeni ?? []),
        v.opomba ?? null, JSON.stringify(v.prevodi ?? {}), new Date().toISOString(),
      );
    return id;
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

  async posodobiUporabnika(id: string, v: { ime?: string; vloga?: Vloga; aktiven?: boolean }) {
    const o = await this.uporabnikPoId(id);
    if (!o) throw new Error("Uporabnik ne obstaja.");
    const ime = (v.ime ?? o.ime).trim();
    if (!ime) throw new Error("Ime je obvezno.");
    this.db
      .prepare("update uporabniki set ime = ?, vloga = ?, aktiven = ? where id = ?")
      .run(ime, v.vloga ?? o.vloga, (v.aktiven ?? o.aktiven) ? 1 : 0, id);
    return (await this.uporabnikPoId(id))!;
  }

  async nastaviJezik(id: string, jezik: Jezik) {
    this.db.prepare("update uporabniki set jezik = ? where id = ?").run(jezik, id);
  }

  async nastaviPin(id: string, pin: string) {
    preveriPin(pin);
    if (!(await this.uporabnikPoId(id))) throw new Error("Uporabnik ne obstaja.");
    const drugi = this.db.prepare("select pin_hash from uporabniki where id <> ?").all(id) as Vrstica[];
    for (const v of drugi) {
      if (await bcrypt.compare(pin, v.pin_hash as string)) throw new Error("Ta PIN že uporablja nekdo drug.");
    }
    this.db.prepare("update uporabniki set pin_hash = ? where id = ?").run(await bcrypt.hash(pin, BCRYPT_KROGI), id);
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
      prevodi: JSON.parse((r.prevodi as string) || "{}"),
      sestavine: vse("sestavine").map((s) => ({
        kljuc: s.kljuc as string,
        surovinaId: (s.surovina_id as string | null) ?? null,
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
        v.stdCasPospravljanjeMin, v.aktiven ? 1 : 0, JSON.stringify(v.prevodi ?? {}),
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
             std_cas_pospravljanje_min=?, aktiven=?, prevodi=?, trenutna_verzija=? where id=?`,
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
             std_cas_pospravljanje_min, aktiven, prevodi, trenutna_verzija, id)
             values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          )
          .run(...polja, verzija, rid);
      }

      const r = rid;
      v.sestavine.forEach((s, i) =>
        this.db
          .prepare(
            "insert into sestavine (id, recept_id, kljuc, surovina_id, ime, kolicina_g, vrstni_red) values (?,?,?,?,?,?,?)",
          )
          .run(randomUUID(), r, s.kljuc, s.surovinaId ?? null, s.ime, s.kolicinaG, i),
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
  async receptVerzija(receptId: string, verzija: number): Promise<ReceptVsebina | null> {
    const v = this.db
      .prepare("select vsebina from recept_verzije where recept_id = ? and verzija = ?")
      .get(receptId, verzija) as { vsebina: string } | undefined;
    return v ? JSON.parse(v.vsebina) : null;
  }

  // --- Surovine ------------------------------------------------------------

  async seznamSurovin() {
    return (this.db.prepare("select * from surovine").all() as Vrstica[])
      .map(vSurovino)
      .sort((a, b) => a.ime.localeCompare(b.ime, "sl"));
  }

  async dodajSurovino(v: PodatkiSurovine) {
    if (!v.ime.trim()) throw new Error("Ime surovine je obvezno.");
    if (this.surovinaPoImenu(v.ime)) throw new Error(`Surovina »${v.ime.trim()}« že obstaja.`);
    const id = this.vstaviSurovino(v);
    return vSurovino(this.db.prepare("select * from surovine where id = ?").get(id) as Vrstica);
  }

  async posodobiSurovino(id: string, v: Partial<PodatkiSurovine> & { aktivna?: boolean }) {
    const o = this.db.prepare("select * from surovine where id = ?").get(id) as Vrstica | undefined;
    if (!o) throw new Error("Surovina ne obstaja.");
    const zdaj = { ...vSurovino(o), ...v };
    if (!zdaj.ime.trim()) throw new Error("Ime surovine je obvezno.");
    const drug = this.surovinaPoImenu(zdaj.ime);
    if (drug && drug.id !== id) throw new Error(`Surovina »${zdaj.ime.trim()}« že obstaja.`);
    this.db
      .prepare(
        "update surovine set ime=?, enota=?, kategorija=?, alergeni=?, opomba=?, prevodi=?, aktivna=? where id=?",
      )
      .run(
        zdaj.ime.trim(), zdaj.enota, zdaj.kategorija, JSON.stringify(zdaj.alergeni), zdaj.opomba,
        JSON.stringify(zdaj.prevodi), zdaj.aktivna ? 1 : 0, id,
      );
    return vSurovino(this.db.prepare("select * from surovine where id = ?").get(id) as Vrstica);
  }

  // --- Izvedbe --------------------------------------------------------------

  async ustvariIzvedbo(v: NovaIzvedba): Promise<string> {
    const id = randomUUID();
    this.db
      .prepare(
        `insert into izvedbe (id, plan_naloga_id, uporabnik_id, recept_id, recept_verzija, faktor_sarze,
         razdelitev, planirano_g, status, zacetek) values (?,?,?,?,?,?,?,?, 'priprava', ?)`,
      )
      .run(
        id, v.planNalogaId, v.uporabnikId, v.receptId, v.receptVerzija, v.faktor,
        JSON.stringify(v.narocilo), v.planiranoG, new Date(v.zacetek).toISOString(),
      );
    this.db
      .prepare("insert into izvedbe_koraki (id, izvedba_id, korak_st, faza, zacetek) values (?,?,null,'priprava',?)")
      .run(randomUUID(), id, new Date(v.zacetek).toISOString());
    return id;
  }

  async izvedbaPoId(id: string) {
    const v = this.db.prepare("select * from izvedbe where id = ?").get(id) as Vrstica | undefined;
    return v ? vIzvedbo(v) : null;
  }

  async dogodkiIzvedbe(izvedbaId: string): Promise<ShranjenDogodek[]> {
    return (
      this.db
        .prepare("select * from izvedbe_dogodki where izvedba_id = ? order by zap_st")
        .all(izvedbaId) as Vrstica[]
    ).map((d) => ({
      id: d.id as string,
      zapSt: d.zap_st as number,
      vrsta: d.vrsta as string,
      podatki: d.podatki ? JSON.parse(d.podatki as string) : {},
      cas: Date.parse(d.cas as string),
    }));
  }

  async dodajDogodke(izvedbaId: string, dogodki: ShranjenDogodek[]) {
    const ins = this.db.prepare(
      `insert or ignore into izvedbe_dogodki (id, izvedba_id, zap_st, vrsta, podatki, cas, prejeto)
       values (?,?,?,?,?,?,?)`,
    );
    return this.transakcija(() => {
      let novih = 0;
      const zdaj = new Date().toISOString();
      for (const d of dogodki) {
        const r = ins.run(
          d.id, izvedbaId, d.zapSt, d.vrsta, JSON.stringify(d.podatki), new Date(d.cas).toISOString(), zdaj,
        );
        novih += Number(r.changes);
      }
      return novih;
    });
  }

  async shraniIzracunIzvedbe(izvedbaId: string, v: IzracunIzvedbe) {
    const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());
    this.transakcija(() => {
      this.db
        .prepare(
          `update izvedbe set status=?, konec=?, izplen_kosi=?, izplen_g=?, izplen_pct=?, komentar=? where id=?`,
        )
        .run(
          v.status, iso(v.konec), v.izplenKosi ? JSON.stringify(v.izplenKosi) : null, v.izplenG,
          v.izplenPct, v.komentar, izvedbaId,
        );
      this.db.prepare("delete from izvedbe_koraki where izvedba_id = ?").run(izvedbaId);
      this.db.prepare("delete from pavze where izvedba_id = ?").run(izvedbaId);
      const k = this.db.prepare(
        "insert into izvedbe_koraki (id, izvedba_id, korak_st, faza, zacetek, konec, kkt_potrjeno) values (?,?,?,?,?,?,?)",
      );
      for (const r of v.koraki) {
        k.run(randomUUID(), izvedbaId, r.korakSt, r.faza, iso(r.zacetek), iso(r.konec), r.kkt ? JSON.stringify(r.kkt) : null);
      }
      const p = this.db.prepare(
        "insert into pavze (id, uporabnik_id, izvedba_id, vrsta, opomba, zacetek, konec) values (?,?,?,?,?,?,?)",
      );
      for (const r of v.pavze)
        p.run(randomUUID(), v.uporabnikId, izvedbaId, r.vrsta, r.razlog ?? null, iso(r.zacetek), iso(r.konec));
    });
  }

  async zadnjaIzvedbaRecepta(receptId: string) {
    const v = this.db
      .prepare("select * from izvedbe where recept_id = ? and status = 'koncano' order by zacetek desc limit 1")
      .get(receptId) as Vrstica | undefined;
    return v ? vIzvedbo(v) : null;
  }

  async odprteIzvedbeUporabnika(uporabnikId: string) {
    return (
      this.db
        .prepare(
          "select * from izvedbe where uporabnik_id = ? and status not in ('koncano','preklicano') order by zacetek desc",
        )
        .all(uporabnikId) as Vrstica[]
    ).map(vIzvedbo);
  }

  // --- Plan dela -----------------------------------------------------------

  private static PLAN_SELECT = `select pn.*, r.ime as recept_ime, u1.ime as prevzel_ime, u2.ime as koncal_ime
    from plan_naloge pn
    left join recepti r on r.id = pn.recept_id
    left join uporabniki u1 on u1.id = pn.prevzel_id
    left join uporabniki u2 on u2.id = pn.koncal_id`;

  async planNaloge(od: string, do_: string) {
    return (
      this.db
        .prepare(`${LokalniPodatki.PLAN_SELECT} where pn.datum between ? and ? and pn.arhivirano is null order by pn.datum, pn.vrstni_red`)
        .all(od, do_) as Vrstica[]
    ).map(vNalogo);
  }

  async planNalogaPoId(id: string) {
    const v = this.db.prepare(`${LokalniPodatki.PLAN_SELECT} where pn.id = ?`).get(id) as Vrstica | undefined;
    return v ? vNalogo(v) : null;
  }

  async dodajPlanNalogo(v: NovaPlanNaloga) {
    const id = randomUUID();
    const { n } = this.db
      .prepare("select coalesce(max(vrstni_red), -1) + 1 as n from plan_naloge where datum = ?")
      .get(v.datum) as { n: number };
    this.db
      .prepare(
        `insert into plan_naloge (id, datum, vrstni_red, recept_id, besedilo, razdelitev, opomba, status)
         values (?,?,?,?,?,?,?,'odprto')`,
      )
      .run(id, v.datum, n, v.receptId, v.besedilo, v.narocilo ? JSON.stringify(v.narocilo) : null, v.opomba);
    return id;
  }

  async arhivirajPlanNalogo(id: string, uporabnikId: string) {
    this.db
      .prepare("update plan_naloge set arhivirano = ?, arhiviral_id = ? where id = ? and arhivirano is null")
      .run(new Date().toISOString(), uporabnikId, id);
  }

  async prevzemiNalogo(id: string, uporabnikId: string) {
    const r = this.db
      .prepare("update plan_naloge set status='prevzeto', prevzel_id=?, prevzel_cas=? where id=? and status='odprto' and arhivirano is null")
      .run(uporabnikId, new Date().toISOString(), id);
    return Number(r.changes) === 1;
  }

  async posodobiNalogo(id: string, s: SpremembaNaloge) {
    const zdaj = new Date().toISOString();
    if (s.status !== undefined) this.db.prepare("update plan_naloge set status=? where id=?").run(s.status, id);
    if (s.prevzelId !== undefined)
      this.db
        .prepare("update plan_naloge set prevzel_id=?, prevzel_cas=? where id=?")
        .run(s.prevzelId, s.prevzelId ? zdaj : null, id);
    if (s.koncalId !== undefined)
      this.db
        .prepare("update plan_naloge set koncal_id=?, koncal_cas=? where id=?")
        .run(s.koncalId, s.koncalId ? zdaj : null, id);
  }

  async razporediDan(datum: string, ids: string[]) {
    const u = this.db.prepare("update plan_naloge set datum = ?, vrstni_red = ? where id = ?");
    this.transakcija(() => ids.forEach((id, i) => u.run(datum, i, id)));
  }

  // --- Fiksne naloge --------------------------------------------------------

  async seznamFiksnih() {
    return (
      this.db
        .prepare(
          `select f.*, r.ime as recept_ime from fiksne_naloge f left join recepti r on r.id = f.recept_id
           order by f.dan_v_tednu, f.ustvarjeno`,
        )
        .all() as Vrstica[]
    ).map(vFiksno);
  }

  async dodajFiksno(v: NovaFiksnaNaloga) {
    const id = randomUUID();
    this.db
      .prepare(
        `insert into fiksne_naloge (id, dan_v_tednu, recept_id, besedilo, razdelitev, opomba, aktivna, ustvarjeno)
         values (?,?,?,?,?,?,1,?)`,
      )
      .run(
        id, v.danVTednu, v.receptId, v.besedilo, v.narocilo ? JSON.stringify(v.narocilo) : null, v.opomba,
        new Date().toISOString(),
      );
    return id;
  }

  async nastaviFiksnoAktivno(id: string, aktivna: boolean) {
    this.db.prepare("update fiksne_naloge set aktivna = ? where id = ?").run(aktivna ? 1 : 0, id);
  }

  async dodajIzFiksne(f: FiksnaNaloga, datum: string) {
    const { n } = this.db
      .prepare("select coalesce(max(vrstni_red), -1) + 1 as n from plan_naloge where datum = ?")
      .get(datum) as { n: number };
    const r = this.db
      .prepare(
        `insert or ignore into plan_naloge
         (id, datum, vrstni_red, recept_id, besedilo, razdelitev, opomba, status, fiksna_naloga_id, fiksna_datum)
         values (?,?,?,?,?,?,?,'odprto',?,?)`,
      )
      .run(
        randomUUID(), datum, n, f.receptId, f.besedilo, f.narocilo ? JSON.stringify(f.narocilo) : null, f.opomba, f.id,
        datum,
      );
    return Number(r.changes) === 1;
  }

  async koncaneIzvedbe(f: FilterRezultatov): Promise<IzvedbaZaRezultate[]> {
    const pogoji = ["i.status = 'koncano'", "i.konec >= ?", "i.konec < ?"];
    const vrednosti: string[] = [new Date(f.od).toISOString(), new Date(f.do_).toISOString()];
    if (f.uporabnikId) {
      pogoji.push("i.uporabnik_id = ?");
      vrednosti.push(f.uporabnikId);
    }
    if (f.receptId) {
      pogoji.push("i.recept_id = ?");
      vrednosti.push(f.receptId);
    }
    const vrstice = this.db
      .prepare(
        `select i.*, u.ime as uporabnik_ime, r.ime as recept_ime from izvedbe i
         join uporabniki u on u.id = i.uporabnik_id join recepti r on r.id = i.recept_id
         where ${pogoji.join(" and ")} order by i.konec desc limit 2000`,
      )
      .all(...vrednosti) as Vrstica[];
    const ms = (x: unknown) => (x ? Date.parse(x as string) : null);
    const koraki = this.db.prepare("select faza, zacetek, konec from izvedbe_koraki where izvedba_id = ?");
    const pavze = this.db.prepare("select vrsta, zacetek, konec from pavze where izvedba_id = ?");
    const odpisi = this.db.prepare("select enota, sum(kolicina) as s from odpisi where izvedba_id = ? group by enota");
    return vrstice.map((v) => {
      const o = odpisi.all(v.id as string) as { enota: string; s: number }[];
      return {
        izvedba: vIzvedbo(v),
        uporabnikIme: v.uporabnik_ime as string,
        receptIme: v.recept_ime as string,
        koraki: (koraki.all(v.id as string) as Vrstica[]).map((k) => ({
          faza: k.faza as Faza,
          zacetek: ms(k.zacetek)!,
          konec: ms(k.konec),
        })),
        pavze: (pavze.all(v.id as string) as Vrstica[]).map((k) => ({
          vrsta: k.vrsta as string,
          zacetek: ms(k.zacetek)!,
          konec: ms(k.konec),
        })),
        odpisG: o.find((x) => x.enota === "g")?.s ?? 0,
        odpisKos: o.find((x) => x.enota === "kos")?.s ?? 0,
      };
    });
  }

  // --- Odpisi ---------------------------------------------------------------

  async dodajOdpis(v: Omit<Odpis, "id" | "datum">): Promise<Odpis> {
    const o: Odpis = { ...v, id: randomUUID(), datum: new Date().toISOString() };
    this.db
      .prepare(
        `insert into odpisi (id, datum, uporabnik_id, izvedba_id, izdelek_ali_surovina, kolicina, enota, razlog, opomba)
         values (?,?,?,?,?,?,?,?,?)`,
      )
      .run(o.id, o.datum, o.uporabnikId, o.izvedbaId, o.izdelekAliSurovina, o.kolicina, o.enota, o.razlog, o.opomba);
    return o;
  }

  async odpisiObdobja(od: string, do_: string, uporabnikId: string | null): Promise<OdpisPrikaz[]> {
    const pogoj = uporabnikId ? "and o.uporabnik_id = ?" : "";
    return (
      this.db
        .prepare(
          `select o.*, u.ime as uporabnik_ime, r.ime as recept_ime from odpisi o
           join uporabniki u on u.id = o.uporabnik_id
           left join izvedbe i on i.id = o.izvedba_id
           left join recepti r on r.id = i.recept_id
           where o.datum >= ? and o.datum < ? ${pogoj} order by o.datum desc`,
        )
        .all(...[new Date(od).toISOString(), new Date(do_).toISOString(), ...(uporabnikId ? [uporabnikId] : [])]) as Vrstica[]
    ).map((v) => ({ ...vOdpis(v), uporabnikIme: v.uporabnik_ime as string, receptIme: (v.recept_ime as string | null) ?? null }));
  }

  async odpisiIzvedbe(izvedbaId: string): Promise<Odpis[]> {
    return (
      this.db.prepare("select * from odpisi where izvedba_id = ? order by datum").all(izvedbaId) as Vrstica[]
    ).map(vOdpis);
  }
}

function vIzvedbo(v: Vrstica): IzvedbaPodatki {
  const ms = (x: unknown) => (x ? Date.parse(x as string) : null);
  return {
    id: v.id as string,
    uporabnikId: v.uporabnik_id as string,
    receptId: v.recept_id as string,
    receptVerzija: v.recept_verzija as number,
    planNalogaId: (v.plan_naloga_id as string | null) ?? null,
    faktor: v.faktor_sarze as number,
    narocilo: v.razdelitev ? JSON.parse(v.razdelitev as string) : { nacin: "sarze", sarze: 1, kosi: {} },
    planiranoG: (v.planirano_g as number | null) ?? 0,
    status: v.status as IzvedbaPodatki["status"],
    zacetek: ms(v.zacetek)!,
    konec: ms(v.konec),
    izplenKosi: v.izplen_kosi ? JSON.parse(v.izplen_kosi as string) : null,
    izplenG: (v.izplen_g as number | null) ?? null,
    izplenPct: (v.izplen_pct as number | null) ?? null,
    komentar: (v.komentar as string | null) ?? null,
  };
}

function vSurovino(v: Vrstica): Surovina {
  return {
    id: v.id as string,
    ime: v.ime as string,
    enota: v.enota as Surovina["enota"],
    kategorija: (v.kategorija as string | null) ?? null,
    alergeni: JSON.parse((v.alergeni as string) || "[]"),
    opomba: (v.opomba as string | null) ?? null,
    prevodi: JSON.parse((v.prevodi as string) || "{}"),
    aktivna: v.aktivna === 1,
  };
}

function vNalogo(v: Vrstica): PlanNaloga {
  const ms = (x: unknown) => (x ? Date.parse(x as string) : null);
  return {
    id: v.id as string,
    datum: v.datum as string,
    vrstniRed: v.vrstni_red as number,
    receptId: (v.recept_id as string | null) ?? null,
    receptIme: (v.recept_ime as string | null) ?? null,
    besedilo: (v.besedilo as string | null) ?? null,
    narocilo: v.razdelitev ? JSON.parse(v.razdelitev as string) : null,
    opomba: (v.opomba as string | null) ?? null,
    status: v.status as PlanNaloga["status"],
    prevzelId: (v.prevzel_id as string | null) ?? null,
    prevzelIme: (v.prevzel_ime as string | null) ?? null,
    prevzelCas: ms(v.prevzel_cas),
    koncalId: (v.koncal_id as string | null) ?? null,
    koncalIme: (v.koncal_ime as string | null) ?? null,
    koncalCas: ms(v.koncal_cas),
    arhivirano: ms(v.arhivirano),
    fiksnaNalogaId: (v.fiksna_naloga_id as string | null) ?? null,
  };
}

function vFiksno(v: Vrstica): FiksnaNaloga {
  return {
    id: v.id as string,
    danVTednu: v.dan_v_tednu as number,
    receptId: (v.recept_id as string | null) ?? null,
    receptIme: (v.recept_ime as string | null) ?? null,
    besedilo: (v.besedilo as string | null) ?? null,
    narocilo: v.razdelitev ? JSON.parse(v.razdelitev as string) : null,
    opomba: (v.opomba as string | null) ?? null,
    aktivna: v.aktivna === 1,
  };
}

function vOdpis(v: Vrstica): Odpis {
  return {
    id: v.id as string,
    datum: v.datum as string,
    uporabnikId: v.uporabnik_id as string,
    izvedbaId: (v.izvedba_id as string | null) ?? null,
    izdelekAliSurovina: v.izdelek_ali_surovina as string,
    kolicina: v.kolicina as number,
    enota: v.enota as Odpis["enota"],
    razlog: v.razlog as Odpis["razlog"],
    opomba: (v.opomba as string | null) ?? null,
  };
}
