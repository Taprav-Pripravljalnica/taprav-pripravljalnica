// Postgres izvedba podatkovne plasti (Supabase). Tabele so iz
// supabase/migrations. Do baze dostopa samo strežnik (povezava DATABASE_URL).

import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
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
  Recept,
  ReceptPovzetek,
  ReceptVerzija,
  ReceptVsebina,
  ShranjenDogodek,
  Uporabnik,
  Vloga,
} from "../tipi";

type Vrstica = Record<string, unknown>;

/** Najmanjši vmesnik do Postgresa (postgres.js v produkciji, PGlite v testih). */
export interface SqlOdjemalec {
  q<T = Vrstica>(sql: string, params?: unknown[]): Promise<T[]>;
  transakcija<T>(fn: (o: SqlOdjemalec) => Promise<T>): Promise<T>;
}

const BCRYPT_KROGI = 10;
const st = (x: unknown) => (x === null || x === undefined ? null : Number(x));
const ms = (x: unknown) => (x === null || x === undefined ? null : new Date(x as string | Date).getTime());
const iso = (x: number | null) => (x === null ? null : new Date(x).toISOString());
const js = (x: unknown) => (x === null || x === undefined ? null : JSON.stringify(x));

function vUporabnika(v: Vrstica): Uporabnik {
  return {
    id: v.id as string,
    ime: v.ime as string,
    vloga: v.vloga as Vloga,
    aktiven: v.aktiven === true,
    jezik: ((v.jezik as Jezik) ?? "sl") as Jezik,
  };
}

function vIzvedbo(v: Vrstica): IzvedbaPodatki {
  return {
    id: v.id as string,
    uporabnikId: v.uporabnik_id as string,
    receptId: v.recept_id as string,
    receptVerzija: Number(v.recept_verzija),
    planNalogaId: (v.plan_naloga_id as string | null) ?? null,
    faktor: Number(v.faktor_sarze),
    narocilo: (v.razdelitev as IzvedbaPodatki["narocilo"]) ?? { nacin: "sarze", sarze: 1, kosi: {} },
    planiranoG: st(v.planirano_g) ?? 0,
    status: v.status as IzvedbaPodatki["status"],
    zacetek: ms(v.zacetek)!,
    konec: ms(v.konec),
    izplenKosi: (v.izplen_kosi as Record<string, number> | null) ?? null,
    izplenG: st(v.izplen_g),
    izplenPct: st(v.izplen_pct),
    komentar: (v.komentar as string | null) ?? null,
  };
}

function vSurovino(v: Vrstica): Surovina {
  return {
    id: v.id as string,
    ime: v.ime as string,
    enota: v.enota as Surovina["enota"],
    kategorija: (v.kategorija as string | null) ?? null,
    alergeni: (v.alergeni as string[]) ?? [],
    opomba: (v.opomba as string | null) ?? null,
    prevodi: (v.prevodi as Surovina["prevodi"]) ?? {},
    aktivna: v.aktivna === true,
  };
}

function vNalogo(v: Vrstica): PlanNaloga {
  return {
    id: v.id as string,
    datum: v.datum_besedilo as string,
    vrstniRed: Number(v.vrstni_red),
    receptId: (v.recept_id as string | null) ?? null,
    receptIme: (v.recept_ime as string | null) ?? null,
    besedilo: (v.besedilo as string | null) ?? null,
    narocilo: (v.razdelitev as PlanNaloga["narocilo"]) ?? null,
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
    danVTednu: Number(v.dan_v_tednu),
    receptId: (v.recept_id as string | null) ?? null,
    receptIme: (v.recept_ime as string | null) ?? null,
    besedilo: (v.besedilo as string | null) ?? null,
    narocilo: (v.razdelitev as FiksnaNaloga["narocilo"]) ?? null,
    opomba: (v.opomba as string | null) ?? null,
    aktivna: v.aktivna === true,
  };
}

function vOdpis(v: Vrstica): Odpis {
  return {
    id: v.id as string,
    datum: new Date(v.datum as string).toISOString(),
    uporabnikId: v.uporabnik_id as string,
    izvedbaId: (v.izvedba_id as string | null) ?? null,
    izdelekAliSurovina: v.izdelek_ali_surovina as string,
    kolicina: Number(v.kolicina),
    enota: v.enota as Odpis["enota"],
    razlog: v.razlog as Odpis["razlog"],
    opomba: (v.opomba as string | null) ?? null,
  };
}

export class PostgresPodatki implements Podatki {
  constructor(private db: SqlOdjemalec) {}

  // --- Uporabniki -----------------------------------------------------------

  async seznamUporabnikov() {
    return (await this.db.q("select * from uporabniki order by ime")).map(vUporabnika);
  }

  async uporabnikPoId(id: string) {
    const [v] = await this.db.q("select * from uporabniki where id = $1", [id]);
    return v ? vUporabnika(v) : null;
  }

  async uporabnikPoPinu(pin: string) {
    if (!/^\d{4}$/.test(pin)) return null;
    for (const v of await this.db.q("select * from uporabniki where aktiven")) {
      if (await bcrypt.compare(pin, v.pin_hash as string)) return vUporabnika(v);
    }
    return null;
  }

  async ustvariUporabnika({ ime, vloga, pin }: { ime: string; vloga: Vloga; pin: string }) {
    if (!/^\d{4}$/.test(pin)) throw new Error("PIN mora imeti točno 4 števke.");
    if (!ime.trim()) throw new Error("Ime je obvezno.");
    for (const v of await this.db.q("select pin_hash from uporabniki")) {
      if (await bcrypt.compare(pin, v.pin_hash as string)) throw new Error("Ta PIN že uporablja nekdo drug.");
    }
    const [v] = await this.db.q(
      "insert into uporabniki (ime, pin_hash, vloga) values ($1, $2, $3) returning *",
      [ime.trim(), await bcrypt.hash(pin, BCRYPT_KROGI), vloga],
    );
    return vUporabnika(v);
  }

  async posodobiUporabnika(id: string, v: { ime?: string; vloga?: Vloga; aktiven?: boolean }) {
    const o = await this.uporabnikPoId(id);
    if (!o) throw new Error("Uporabnik ne obstaja.");
    const ime = (v.ime ?? o.ime).trim();
    if (!ime) throw new Error("Ime je obvezno.");
    const [r] = await this.db.q("update uporabniki set ime = $1, vloga = $2, aktiven = $3 where id = $4 returning *", [
      ime,
      v.vloga ?? o.vloga,
      v.aktiven ?? o.aktiven,
      id,
    ]);
    return vUporabnika(r);
  }

  async nastaviJezik(id: string, jezik: Jezik) {
    await this.db.q("update uporabniki set jezik = $1 where id = $2", [jezik, id]);
  }

  async nastaviPin(id: string, pin: string) {
    if (!/^\d{4}$/.test(pin)) throw new Error("PIN mora imeti točno 4 števke.");
    if (!(await this.uporabnikPoId(id))) throw new Error("Uporabnik ne obstaja.");
    for (const v of await this.db.q("select pin_hash from uporabniki where id <> $1", [id])) {
      if (await bcrypt.compare(pin, v.pin_hash as string)) throw new Error("Ta PIN že uporablja nekdo drug.");
    }
    await this.db.q("update uporabniki set pin_hash = $1 where id = $2", [await bcrypt.hash(pin, BCRYPT_KROGI), id]);
  }

  // --- Omejitev poskusov prijave -------------------------------------------

  async prijavaZaklenjenaDo(kljuc: string) {
    const [v] = await this.db.q<{ zaklenjeno_do: string | Date | null }>(
      "select zaklenjeno_do from prijava_poskusi where kljuc = $1",
      [kljuc],
    );
    const do_ = ms(v?.zaklenjeno_do);
    return do_ !== null && do_ > Date.now() ? new Date(do_).toISOString() : null;
  }

  async zabeleziNapacnoPrijavo(kljuc: string) {
    const napacni = (await this.steviloNapacnihPrijav(kljuc)) + 1;
    const zaklep = napacni >= MAKS_NAPACNIH_PRIJAV;
    await this.db.q(
      `insert into prijava_poskusi (kljuc, napacni, zaklenjeno_do) values ($1, $2, $3::timestamptz)
       on conflict (kljuc) do update set napacni = excluded.napacni, zaklenjeno_do = excluded.zaklenjeno_do`,
      [kljuc, zaklep ? 0 : napacni, zaklep ? iso(Date.now() + ZAKLEP_PRIJAVE_MS) : null],
    );
  }

  async steviloNapacnihPrijav(kljuc: string) {
    const [v] = await this.db.q("select napacni from prijava_poskusi where kljuc = $1", [kljuc]);
    return Number(v?.napacni ?? 0);
  }

  async pocistiPoskusePrijave(kljuc: string) {
    await this.db.q("delete from prijava_poskusi where kljuc = $1", [kljuc]);
  }

  // --- Recepti --------------------------------------------------------------

  async seznamReceptov(): Promise<ReceptPovzetek[]> {
    return (
      await this.db.q("select id, stevilka, ime, kategorija, aktiven from recepti order by stevilka nulls last, ime")
    ).map((v) => ({
      id: v.id as string,
      stevilka: st(v.stevilka),
      ime: v.ime as string,
      kategorija: (v.kategorija as string | null) ?? null,
      aktiven: v.aktiven === true,
    }));
  }

  async receptPoId(id: string): Promise<Recept | null> {
    const [r] = await this.db.q("select * from recepti where id = $1", [id]);
    if (!r) return null;
    const vse = (t: string, red = "vrstni_red") =>
      this.db.q(`select * from ${t} where recept_id = $1 order by ${red}`, [id]);
    const [sestavine, pripomocki, kkt, embalaza, koraki, korakiKkt] = await Promise.all([
      vse("sestavine"),
      vse("pripomocki"),
      vse("kkt_pred_zacetkom"),
      vse("embalaza", "prioriteta"),
      vse("koraki"),
      this.db.q(
        `select kk.* from koraki_kkt kk join koraki k on k.id = kk.korak_id
         where k.recept_id = $1 order by kk.vrstni_red`,
        [id],
      ),
    ]);
    return {
      id: r.id as string,
      trenutnaVerzija: Number(r.trenutna_verzija),
      stevilka: st(r.stevilka),
      ime: r.ime as string,
      kategorija: (r.kategorija as string | null) ?? null,
      osnovnaSarzaG: Number(r.osnovna_sarza_g),
      izgubePct: Number(r.izgube_pct),
      rokUporabeDni: st(r.rok_uporabe_dni),
      shranjevanje: (r.shranjevanje as string | null) ?? null,
      alergeni: (r.alergeni as string[]) ?? [],
      stdCasPripravaMin: Number(r.std_cas_priprava_min),
      stdCasDeloMin: Number(r.std_cas_delo_min),
      stdCasPospravljanjeMin: Number(r.std_cas_pospravljanje_min),
      aktiven: r.aktiven === true,
      prevodi: (r.prevodi as Recept["prevodi"]) ?? {},
      sestavine: sestavine.map((s) => ({
        kljuc: s.kljuc as string,
        surovinaId: (s.surovina_id as string | null) ?? null,
        ime: s.ime as string,
        kolicinaG: Number(s.kolicina_g),
      })),
      pripomocki: pripomocki.map((p) => p.ime as string),
      kktPredZacetkom: kkt.map((k) => k.besedilo as string),
      embalaza: embalaza.map((e) => ({
        kljuc: e.kljuc as string,
        ime: e.ime as string,
        vsebinaG: Number(e.vsebina_g),
        kupec: e.kupec as string,
        prioriteta: Number(e.prioriteta),
        nalepka: e.nalepka === true,
      })),
      koraki: koraki.map((k) => ({
        id: k.id as string,
        faza: k.faza as Faza,
        besedilo: k.besedilo as string,
        pogoj: (k.pogoj as string | null) ?? null,
        timerMin: st(k.timer_min),
        videoUrl: (k.video_url as string | null) ?? null,
        stdCasMin: st(k.std_cas_min),
        kkt: korakiKkt.filter((x) => x.korak_id === k.id).map((x) => x.besedilo as string),
      })),
    };
  }

  async shraniRecept(v: ReceptVsebina, spremenilId: string | null, id?: string) {
    if (!v.ime.trim()) throw new Error("Ime recepta je obvezno.");
    if (!(v.osnovnaSarzaG > 0)) throw new Error("Osnovna šarža mora biti večja od 0.");
    const rid = await this.db.transakcija(async (t) => {
      const polja = [
        v.stevilka, v.ime.trim(), v.kategorija, v.osnovnaSarzaG, v.izgubePct, v.rokUporabeDni,
        v.shranjevanje, JSON.stringify(v.alergeni), v.stdCasPripravaMin, v.stdCasDeloMin,
        v.stdCasPospravljanjeMin, v.aktiven, JSON.stringify(v.prevodi ?? {}),
      ];
      let rid = id;
      let verzija = 1;
      if (rid) {
        const [o] = await t.q("select trenutna_verzija from recepti where id = $1 for update", [rid]);
        if (!o) throw new Error("Recept ne obstaja.");
        verzija = Number(o.trenutna_verzija) + 1;
        await t.q(
          `update recepti set stevilka=$1, ime=$2, kategorija=$3, osnovna_sarza_g=$4, izgube_pct=$5,
           rok_uporabe_dni=$6, shranjevanje=$7, alergeni=array(select jsonb_array_elements_text($8::jsonb)),
           std_cas_priprava_min=$9, std_cas_delo_min=$10, std_cas_pospravljanje_min=$11, aktiven=$12,
           prevodi=$13::jsonb, trenutna_verzija=$14 where id=$15`,
          [...polja, verzija, rid],
        );
        for (const tab of ["sestavine", "pripomocki", "kkt_pred_zacetkom", "embalaza", "koraki"]) {
          await t.q(`delete from ${tab} where recept_id = $1`, [rid]);
        }
      } else {
        rid = randomUUID();
        await t.q(
          `insert into recepti (stevilka, ime, kategorija, osnovna_sarza_g, izgube_pct, rok_uporabe_dni,
           shranjevanje, alergeni, std_cas_priprava_min, std_cas_delo_min, std_cas_pospravljanje_min,
           aktiven, prevodi, trenutna_verzija, id)
           values ($1,$2,$3,$4,$5,$6,$7,array(select jsonb_array_elements_text($8::jsonb)),$9,$10,$11,$12,$13::jsonb,$14,$15)`,
          [...polja, verzija, rid],
        );
      }
      for (const [i, s] of v.sestavine.entries())
        await t.q(
          "insert into sestavine (recept_id, kljuc, surovina_id, ime, kolicina_g, vrstni_red) values ($1,$2,$3,$4,$5,$6)",
          [rid, s.kljuc, s.surovinaId ?? null, s.ime, s.kolicinaG, i],
        );
      for (const [i, p] of v.pripomocki.entries())
        await t.q("insert into pripomocki (recept_id, ime, vrstni_red) values ($1,$2,$3)", [rid, p, i]);
      for (const [i, k] of v.kktPredZacetkom.entries())
        await t.q("insert into kkt_pred_zacetkom (recept_id, besedilo, vrstni_red) values ($1,$2,$3)", [rid, k, i]);
      for (const e of v.embalaza)
        await t.q(
          "insert into embalaza (recept_id, kljuc, ime, vsebina_g, kupec, prioriteta, nalepka) values ($1,$2,$3,$4,$5,$6,$7)",
          [rid, e.kljuc, e.ime, e.vsebinaG, e.kupec, e.prioriteta, e.nalepka],
        );
      for (const [i, k] of v.koraki.entries()) {
        const [kr] = await t.q(
          `insert into koraki (recept_id, vrstni_red, faza, besedilo, pogoj, timer_min, video_url, std_cas_min)
           values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
          [rid, i, k.faza, k.besedilo, k.pogoj, k.timerMin, k.videoUrl, k.stdCasMin],
        );
        for (const [j, b] of k.kkt.entries())
          await t.q("insert into koraki_kkt (korak_id, besedilo, vrstni_red) values ($1,$2,$3)", [kr.id, b, j]);
      }
      const posnetek: ReceptVsebina = {
        ...v,
        koraki: v.koraki.map((k) => {
          const brezId = { ...k };
          delete brezId.id;
          return brezId;
        }),
      };
      await t.q(
        "insert into recept_verzije (recept_id, verzija, vsebina, spremenil_id) values ($1,$2,$3::jsonb,$4)",
        [rid, verzija, JSON.stringify(posnetek), spremenilId],
      );
      return rid;
    });
    return (await this.receptPoId(rid))!;
  }

  async verzijeRecepta(id: string): Promise<ReceptVerzija[]> {
    return (await this.db.q("select * from recept_verzije where recept_id = $1 order by verzija desc", [id])).map(
      (v) => ({
        verzija: Number(v.verzija),
        vsebina: v.vsebina as ReceptVsebina,
        spremenilId: (v.spremenil_id as string | null) ?? null,
        cas: new Date(v.cas as string).toISOString(),
      }),
    );
  }

  async receptVerzija(receptId: string, verzija: number) {
    const [v] = await this.db.q("select vsebina from recept_verzije where recept_id = $1 and verzija = $2", [
      receptId,
      verzija,
    ]);
    return v ? (v.vsebina as ReceptVsebina) : null;
  }

  // --- Surovine ------------------------------------------------------------

  async seznamSurovin() {
    return (await this.db.q("select * from surovine")).map(vSurovino).sort((a, b) => a.ime.localeCompare(b.ime, "sl"));
  }

  private async obstajaIme(ime: string, razen: string | null) {
    const kljuc = ime.trim().toLocaleLowerCase("sl");
    return (await this.seznamSurovin()).some((x) => x.id !== razen && x.ime.toLocaleLowerCase("sl") === kljuc);
  }

  async dodajSurovino(v: PodatkiSurovine) {
    if (!v.ime.trim()) throw new Error("Ime surovine je obvezno.");
    if (await this.obstajaIme(v.ime, null)) throw new Error(`Surovina »${v.ime.trim()}« že obstaja.`);
    const [r] = await this.db.q(
      `insert into surovine (ime, enota, kategorija, alergeni, opomba, prevodi)
       values ($1, $2, $3, array(select jsonb_array_elements_text($4::jsonb)), $5, $6::jsonb) returning *`,
      [v.ime.trim(), v.enota, v.kategorija, JSON.stringify(v.alergeni), v.opomba, JSON.stringify(v.prevodi ?? {})],
    );
    return vSurovino(r);
  }

  async posodobiSurovino(id: string, v: Partial<PodatkiSurovine> & { aktivna?: boolean }) {
    const [o] = await this.db.q("select * from surovine where id = $1", [id]);
    if (!o) throw new Error("Surovina ne obstaja.");
    const zdaj = { ...vSurovino(o), ...v };
    if (!zdaj.ime.trim()) throw new Error("Ime surovine je obvezno.");
    if (await this.obstajaIme(zdaj.ime, id)) throw new Error(`Surovina »${zdaj.ime.trim()}« že obstaja.`);
    const [r] = await this.db.q(
      `update surovine set ime=$1, enota=$2, kategorija=$3, alergeni=array(select jsonb_array_elements_text($4::jsonb)),
       opomba=$5, prevodi=$6::jsonb, aktivna=$7 where id=$8 returning *`,
      [
        zdaj.ime.trim(), zdaj.enota, zdaj.kategorija, JSON.stringify(zdaj.alergeni), zdaj.opomba,
        JSON.stringify(zdaj.prevodi), zdaj.aktivna, id,
      ],
    );
    return vSurovino(r);
  }

  // --- Izvedbe --------------------------------------------------------------

  async ustvariIzvedbo(v: NovaIzvedba) {
    return this.db.transakcija(async (t) => {
      const [r] = await t.q(
        `insert into izvedbe (plan_naloga_id, uporabnik_id, recept_id, recept_verzija, faktor_sarze, razdelitev,
         planirano_g, status, zacetek) values ($1,$2,$3,$4,$5,$6::jsonb,$7,'priprava',$8::timestamptz) returning id`,
        [v.planNalogaId, v.uporabnikId, v.receptId, v.receptVerzija, v.faktor, js(v.narocilo), v.planiranoG, iso(v.zacetek)],
      );
      await t.q(
        "insert into izvedbe_koraki (izvedba_id, korak_st, faza, zacetek) values ($1, null, 'priprava', $2::timestamptz)",
        [r.id, iso(v.zacetek)],
      );
      return r.id as string;
    });
  }

  async izvedbaPoId(id: string) {
    const [v] = await this.db.q("select * from izvedbe where id = $1", [id]);
    return v ? vIzvedbo(v) : null;
  }

  async dogodkiIzvedbe(izvedbaId: string): Promise<ShranjenDogodek[]> {
    return (await this.db.q("select * from izvedbe_dogodki where izvedba_id = $1 order by zap_st", [izvedbaId])).map(
      (d) => ({
        id: d.id as string,
        zapSt: Number(d.zap_st),
        vrsta: d.vrsta as string,
        podatki: (d.podatki as Record<string, unknown>) ?? {},
        cas: ms(d.cas)!,
      }),
    );
  }

  async dodajDogodke(izvedbaId: string, dogodki: ShranjenDogodek[]) {
    return this.db.transakcija(async (t) => {
      let novih = 0;
      for (const d of dogodki) {
        const r = await t.q(
          `insert into izvedbe_dogodki (id, izvedba_id, zap_st, vrsta, podatki, cas)
           values ($1,$2,$3,$4,$5::jsonb,$6::timestamptz) on conflict (id) do nothing returning id`,
          [d.id, izvedbaId, d.zapSt, d.vrsta, js(d.podatki), iso(d.cas)],
        );
        novih += r.length;
      }
      return novih;
    });
  }

  async shraniIzracunIzvedbe(izvedbaId: string, v: IzracunIzvedbe) {
    await this.db.transakcija(async (t) => {
      await t.q(
        `update izvedbe set status=$1, konec=$2::timestamptz, izplen_kosi=$3::jsonb, izplen_g=$4, izplen_pct=$5,
         komentar=$6 where id=$7`,
        [v.status, iso(v.konec), js(v.izplenKosi), v.izplenG, v.izplenPct, v.komentar, izvedbaId],
      );
      await t.q("delete from izvedbe_koraki where izvedba_id = $1", [izvedbaId]);
      await t.q("delete from pavze where izvedba_id = $1", [izvedbaId]);
      for (const r of v.koraki)
        await t.q(
          `insert into izvedbe_koraki (izvedba_id, korak_st, faza, zacetek, konec, kkt_potrjeno)
           values ($1,$2,$3,$4::timestamptz,$5::timestamptz,$6::jsonb)`,
          [izvedbaId, r.korakSt, r.faza, iso(r.zacetek), iso(r.konec), js(r.kkt)],
        );
      for (const r of v.pavze)
        await t.q(
          "insert into pavze (uporabnik_id, izvedba_id, vrsta, opomba, zacetek, konec) values ($1,$2,$3,$4,$5::timestamptz,$6::timestamptz)",
          [v.uporabnikId, izvedbaId, r.vrsta, r.razlog ?? null, iso(r.zacetek), iso(r.konec)],
        );
    });
  }

  async zadnjaIzvedbaRecepta(receptId: string) {
    const [v] = await this.db.q(
      "select * from izvedbe where recept_id = $1 and status = 'koncano' order by zacetek desc limit 1",
      [receptId],
    );
    return v ? vIzvedbo(v) : null;
  }

  async odprteIzvedbeUporabnika(uporabnikId: string) {
    return (
      await this.db.q(
        "select * from izvedbe where uporabnik_id = $1 and status not in ('koncano','preklicano') order by zacetek desc",
        [uporabnikId],
      )
    ).map(vIzvedbo);
  }

  // --- Plan dela -----------------------------------------------------------

  private static PLAN_SELECT = `select pn.*, to_char(pn.datum, 'YYYY-MM-DD') as datum_besedilo,
    r.ime as recept_ime, u1.ime as prevzel_ime, u2.ime as koncal_ime
    from plan_naloge pn
    left join recepti r on r.id = pn.recept_id
    left join uporabniki u1 on u1.id = pn.prevzel_id
    left join uporabniki u2 on u2.id = pn.koncal_id`;

  async planNaloge(od: string, do_: string) {
    return (
      await this.db.q(
        `${PostgresPodatki.PLAN_SELECT} where pn.datum between $1::date and $2::date and pn.arhivirano is null order by pn.datum, pn.vrstni_red`,
        [od, do_],
      )
    ).map(vNalogo);
  }

  async planNalogaPoId(id: string) {
    const [v] = await this.db.q(`${PostgresPodatki.PLAN_SELECT} where pn.id = $1`, [id]);
    return v ? vNalogo(v) : null;
  }

  async dodajPlanNalogo(v: NovaPlanNaloga) {
    const [r] = await this.db.q(
      `insert into plan_naloge (datum, vrstni_red, recept_id, besedilo, razdelitev, opomba, status)
       values ($1::date, (select coalesce(max(vrstni_red), -1) + 1 from plan_naloge where datum = $1::date),
               $2, $3, $4::jsonb, $5, 'odprto') returning id`,
      [v.datum, v.receptId, v.besedilo, js(v.narocilo), v.opomba],
    );
    return r.id as string;
  }

  async arhivirajPlanNalogo(id: string, uporabnikId: string) {
    await this.db.q(
      "update plan_naloge set arhivirano = now(), arhiviral_id = $2 where id = $1 and arhivirano is null",
      [id, uporabnikId],
    );
  }

  async prevzemiNalogo(id: string, uporabnikId: string) {
    const r = await this.db.q(
      "update plan_naloge set status='prevzeto', prevzel_id=$1, prevzel_cas=now() where id=$2 and status='odprto' and arhivirano is null returning id",
      [uporabnikId, id],
    );
    return r.length === 1;
  }

  async posodobiNalogo(id: string, s: SpremembaNaloge) {
    if (s.status !== undefined) await this.db.q("update plan_naloge set status=$1 where id=$2", [s.status, id]);
    if (s.prevzelId !== undefined)
      await this.db.q(
        "update plan_naloge set prevzel_id=$1, prevzel_cas=case when $1::uuid is null then null else now() end where id=$2",
        [s.prevzelId, id],
      );
    if (s.koncalId !== undefined)
      await this.db.q(
        "update plan_naloge set koncal_id=$1, koncal_cas=case when $1::uuid is null then null else now() end where id=$2",
        [s.koncalId, id],
      );
  }

  async razporediDan(datum: string, ids: string[]) {
    await this.db.transakcija(async (t) => {
      for (const [i, id] of ids.entries())
        await t.q("update plan_naloge set datum = $1::date, vrstni_red = $2 where id = $3", [datum, i, id]);
    });
  }

  // --- Fiksne naloge --------------------------------------------------------

  async seznamFiksnih() {
    return (
      await this.db.q(
        `select f.*, r.ime as recept_ime from fiksne_naloge f left join recepti r on r.id = f.recept_id
         order by f.dan_v_tednu, f.ustvarjeno`,
      )
    ).map(vFiksno);
  }

  async dodajFiksno(v: NovaFiksnaNaloga) {
    const [r] = await this.db.q(
      `insert into fiksne_naloge (dan_v_tednu, recept_id, besedilo, razdelitev, opomba)
       values ($1, $2, $3, $4::jsonb, $5) returning id`,
      [v.danVTednu, v.receptId, v.besedilo, js(v.narocilo), v.opomba],
    );
    return r.id as string;
  }

  async nastaviFiksnoAktivno(id: string, aktivna: boolean) {
    await this.db.q("update fiksne_naloge set aktivna = $1 where id = $2", [aktivna, id]);
  }

  async dodajIzFiksne(f: FiksnaNaloga, datum: string) {
    const r = await this.db.q(
      `insert into plan_naloge
       (datum, vrstni_red, recept_id, besedilo, razdelitev, opomba, status, fiksna_naloga_id, fiksna_datum)
       values ($1::date, (select coalesce(max(vrstni_red), -1) + 1 from plan_naloge where datum = $1::date),
               $2, $3, $4::jsonb, $5, 'odprto', $6, $1::date)
       on conflict (fiksna_naloga_id, fiksna_datum) where fiksna_naloga_id is not null do nothing returning id`,
      [datum, f.receptId, f.besedilo, js(f.narocilo), f.opomba, f.id],
    );
    return r.length === 1;
  }

  async koncaneIzvedbe(f: FilterRezultatov): Promise<IzvedbaZaRezultate[]> {
    const vrstice = await this.db.q(
      `select i.*, u.ime as uporabnik_ime, r.ime as recept_ime from izvedbe i
       join uporabniki u on u.id = i.uporabnik_id join recepti r on r.id = i.recept_id
       where i.status = 'koncano' and i.konec >= $1::timestamptz and i.konec < $2::timestamptz
         and ($3::uuid is null or i.uporabnik_id = $3::uuid)
         and ($4::uuid is null or i.recept_id = $4::uuid)
       order by i.konec desc limit 2000`,
      [f.od, f.do_, f.uporabnikId, f.receptId],
    );
    if (!vrstice.length) return [];
    const ids = JSON.stringify(vrstice.map((v) => v.id));
    const vIds = "(select (jsonb_array_elements_text($1::jsonb))::uuid)";
    const [koraki, pavze, odpisi] = await Promise.all([
      this.db.q(`select izvedba_id, faza, zacetek, konec from izvedbe_koraki where izvedba_id in ${vIds}`, [ids]),
      this.db.q(`select izvedba_id, vrsta, zacetek, konec from pavze where izvedba_id in ${vIds}`, [ids]),
      this.db.q(
        `select izvedba_id, enota, sum(kolicina) as s from odpisi where izvedba_id in ${vIds} group by izvedba_id, enota`,
        [ids],
      ),
    ]);
    return vrstice.map((v) => ({
      izvedba: vIzvedbo(v),
      uporabnikIme: v.uporabnik_ime as string,
      receptIme: v.recept_ime as string,
      koraki: koraki
        .filter((k) => k.izvedba_id === v.id)
        .map((k) => ({ faza: k.faza as Faza, zacetek: ms(k.zacetek)!, konec: ms(k.konec) })),
      pavze: pavze
        .filter((k) => k.izvedba_id === v.id)
        .map((k) => ({ vrsta: k.vrsta as string, zacetek: ms(k.zacetek)!, konec: ms(k.konec) })),
      odpisG: Number(odpisi.find((x) => x.izvedba_id === v.id && x.enota === "g")?.s ?? 0),
      odpisKos: Number(odpisi.find((x) => x.izvedba_id === v.id && x.enota === "kos")?.s ?? 0),
    }));
  }

  // --- Odpisi ---------------------------------------------------------------

  async dodajOdpis(v: Omit<Odpis, "id" | "datum">) {
    const [r] = await this.db.q(
      `insert into odpisi (uporabnik_id, izvedba_id, izdelek_ali_surovina, kolicina, enota, razlog, opomba)
       values ($1,$2,$3,$4,$5,$6,$7) returning *`,
      [v.uporabnikId, v.izvedbaId, v.izdelekAliSurovina, v.kolicina, v.enota, v.razlog, v.opomba],
    );
    return vOdpis(r);
  }

  async odpisiObdobja(od: string, do_: string, uporabnikId: string | null): Promise<OdpisPrikaz[]> {
    return (
      await this.db.q(
        `select o.*, u.ime as uporabnik_ime, r.ime as recept_ime from odpisi o
         join uporabniki u on u.id = o.uporabnik_id
         left join izvedbe i on i.id = o.izvedba_id
         left join recepti r on r.id = i.recept_id
         where o.datum >= $1::timestamptz and o.datum < $2::timestamptz
           and ($3::uuid is null or o.uporabnik_id = $3::uuid)
         order by o.datum desc`,
        [od, do_, uporabnikId],
      )
    ).map((v) => ({ ...vOdpis(v), uporabnikIme: v.uporabnik_ime as string, receptIme: (v.recept_ime as string | null) ?? null }));
  }

  async odpisiIzvedbe(izvedbaId: string) {
    return (await this.db.q("select * from odpisi where izvedba_id = $1 order by datum", [izvedbaId])).map(vOdpis);
  }
}
