// Postgres izvedba podatkovne plasti (Supabase). Tabele so iz
// supabase/migrations. Do baze dostopa samo strežnik (povezava DATABASE_URL).

import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { mejeIzVrstic } from "@/lib/kkt";
import { ocistiPravice } from "@/lib/pravice";
import {
  MAKS_NAPACNIH_PRIJAV,
  NAJDALJSI_ZAKLEP_PRIJAVE_MIN,
  POZABI_ZAKLEP_PRIJAVE_UR,
  type IzracunIzvedbe,
  type NovaIzvedba,
  type Podatki,
} from "../vmesnik";
import type { PushNarocnina,
  Embalaza,
  Jezik,
  FilterRezultatov,
  IzvedbaZaRezultate,
  FiksnaNaloga,
  NovaFiksnaNaloga,
  CenaSurovine,
  CenikVnos,
  PotrditevTedna,
  Izdaja,
  NarociloKupca,
  StatusNarocila,
  Kupec,
  NarociloKolicine,
  Nastavitve,
  PosnetekStroska,
  PodatkiSurovine,
  Surovina,
  NovaPlanNaloga,
  PlanNaloga,
  SpremembaNaloge,
  Faza,
  IzvedbaPodatki,
  Odpis,
  OdpisPrikaz,
  OdstopanjePrikaz,
  Stetje,
  ZalogaVnos,
  CiljZaloge,
  Recept,
  ReceptPovzetek,
  ReceptVerzija,
  ReceptVsebina,
  ShranjenDogodek,
  Pravica,
  Uporabnik,
  Vloga,
  DelovnaVloga,
  Oprema,
  UvozenaMeritev,
  Skaliranje,
  TipKoraka,
  Osnutek,
  OsnutekNaloga,
  Urnik,
  Odsotnost,
  VrstaOdsotnosti,
  VrstaZaprtja,
  Zaprtje,
  NovaNapaka,
  NovaTezava,
  Napaka,
  Tezava,
} from "../tipi";

/** Id iz naslova ali obrazca je lahko karkoli; Postgres bi pri neveljavnem uuid vrgel napako namesto »ne obstaja«. */
const jeUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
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
/** Vrednost za ::jsonb parameter – gonilnik jo sam pretvori v JSON (ne pošiljaj besedila). */
const js = (x: unknown) => (x === null || x === undefined ? null : x);

function vUporabnika(v: Vrstica): Uporabnik {
  return {
    id: v.id as string,
    ime: v.ime as string,
    vloga: v.vloga as Vloga,
    aktiven: v.aktiven === true,
    jezik: ((v.jezik as Jezik) ?? "sl") as Jezik,
    pravice: ocistiPravice(v.pravice),
    delovneVloge: (v.delovne_vloge as string[]) ?? [],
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
    vrsta: ((v.vrsta as string) ?? "surovina") as Surovina["vrsta"],
    pakiranje: v.pakiranje === null || v.pakiranje === undefined ? null : Number(v.pakiranje),
  };
}

function vCeno(v: Vrstica): CenaSurovine {
  return {
    id: v.id as string,
    surovinaId: v.surovina_id as string,
    cenaNaEnoto: Number(v.cena_eur) / Number(v.kolicina),
    veljaOd: typeof v.velja_od === "string" ? v.velja_od.slice(0, 10) : new Date(v.velja_od as Date).toISOString().slice(0, 10),
    dobavitelj: (v.dobavitelj as string | null) ?? null,
    vnesel: (v.vnesel_ime as string | null) ?? null,
    vneseno: new Date(v.vneseno as string | Date).toISOString(),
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
    vlogaId: (v.vloga_id as string | null) ?? null,
    vlogaIme: (v.vloga_ime as string | null) ?? null,
    privzetiLastnikId: (v.privzeti_lastnik_id as string | null) ?? null,
    privzetiLastnikIme: (v.privzeti_ime as string | null) ?? null,
    vrsta: (v.vrsta as PlanNaloga["vrsta"]) ?? null,
    narociloKupcaId: (v.narocilo_kupca_id as string | null) ?? null,
    stetje: (v.stetje as PlanNaloga["stetje"]) ?? null,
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
    vrsta: (v.vrsta as "obhod" | null) ?? null,
    tedenCikla: v.teden_cikla == null ? null : Number(v.teden_cikla),
    poPotrebi: v.po_potrebi === true,
  };
}

function vOdstopanje(v: Vrstica): OdstopanjePrikaz {
  return {
    id: v.id as string,
    izvedbaId: v.izvedba_id as string,
    izvedbaZacetek: ms(v.izvedba_zacetek)!,
    uporabnikIme: v.uporabnik_ime as string,
    receptIme: v.recept_ime as string,
    korakSt: (v.korak_st as number | null) ?? null,
    kkt: v.kkt as string,
    vrednost: v.vrednost === null ? null : Number(v.vrednost),
    meja: mejeIzVrstic([v]).kktMeje?.[0] ?? null,
    narobe: v.narobe as string,
    ukrep: v.ukrep as string,
    cas: ms(v.cas)!,
  };
}

function vOdpis(v: Vrstica): Odpis {
  return {
    id: v.id as string,
    datum: new Date(v.datum as string).toISOString(),
    uporabnikId: v.uporabnik_id as string,
    izvedbaId: (v.izvedba_id as string | null) ?? null,
    izdelekAliSurovina: v.izdelek_ali_surovina as string,
    vrsta: (v.vrsta as Odpis["vrsta"] | undefined) ?? null,
    surovinaId: (v.surovina_id as string | null) ?? null,
    kolicina: Number(v.kolicina),
    enota: v.enota as Odpis["enota"],
    razlog: v.razlog as Odpis["razlog"],
    opomba: (v.opomba as string | null) ?? null,
  };
}

export class PostgresPodatki implements Podatki {
  constructor(private db: SqlOdjemalec) {}

  transakcija<T>(fn: (p: Podatki) => Promise<T>): Promise<T> {
    return this.db.transakcija((o) => fn(new PostgresPodatki(o)));
  }

  // --- Uporabniki -----------------------------------------------------------

  async seznamUporabnikov() {
    return (await this.db.q("select * from uporabniki order by ime")).map(vUporabnika);
  }

  async uporabnikZaSejo(id: string) {
    if (!jeUuid(id)) return null;
    const [v] = await this.db.q("select * from uporabniki where id = $1", [id]);
    return v ? { uporabnik: vUporabnika(v), pinHash: v.pin_hash as string } : null;
  }

  async uporabnikPoId(id: string) {
    if (!jeUuid(id)) return null;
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

  async posodobiUporabnika(
    id: string,
    v: { ime?: string; vloga?: Vloga; aktiven?: boolean; pravice?: Pravica[]; delovneVloge?: string[] },
  ) {
    const o = await this.uporabnikPoId(id);
    if (!o) throw new Error("Uporabnik ne obstaja.");
    const ime = (v.ime ?? o.ime).trim();
    if (!ime) throw new Error("Ime je obvezno.");
    const [r] = await this.db.q(
      `update uporabniki set ime = $1, vloga = $2, aktiven = $3,
         pravice = array(select jsonb_array_elements_text($4::jsonb)), delovne_vloge = $6::jsonb where id = $5 returning *`,
      [ime, v.vloga ?? o.vloga, v.aktiven ?? o.aktiven, js(ocistiPravice(v.pravice ?? o.pravice)), id, js(v.delovneVloge ?? o.delovneVloge)],
    );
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

  // --- Oprema -------------------------------------------------------------

  async uvozPovezave() {
    return (await this.db.q("select * from uvoz_recepti")).map((v) => ({
      izdelekId: v.izdelek_id as string,
      receptId: v.recept_id as string,
    }));
  }

  async shraniUvozPovezavo(izdelekId: string, receptId: string) {
    await this.db.q(
      "insert into uvoz_recepti (izdelek_id, recept_id) values ($1,$2) on conflict (izdelek_id) do update set recept_id = excluded.recept_id",
      [izdelekId, receptId],
    );
  }

  async uvozeneMeritve(receptId: string): Promise<UvozenaMeritev[]> {
    return (
      await this.db.q("select *, datum::text as dan from uvoz_meritve where recept_id = $1 order by meritev_id, korak_kljuc", [receptId])
    ).map((v) => ({
      meritevId: v.meritev_id as string,
      korakKljuc: v.korak_kljuc as string,
      receptId: v.recept_id as string,
      verzija: v.verzija as number,
      datum: (v.dan as string | null) ?? null,
      minute: v.minute as number,
      faktor: v.faktor as number,
    }));
  }

  async shraniUvozeneMeritve(m: UvozenaMeritev[]) {
    for (const x of m)
      await this.db.q(
        "insert into uvoz_meritve (meritev_id, korak_kljuc, recept_id, verzija, datum, minute, faktor) values ($1,$2,$3,$4,$5,$6,$7) on conflict (meritev_id, korak_kljuc) do update set datum = excluded.datum, minute = excluded.minute, faktor = excluded.faktor",
        [x.meritevId, x.korakKljuc, x.receptId, x.verzija, x.datum, x.minute, x.faktor],
      );
  }

  async seznamOpreme(): Promise<Oprema[]> {
    return (await this.db.q("select * from oprema order by ustvarjeno, id")).map((v) => ({
      id: v.id as string,
      ime: v.ime as string,
      ureNaDan: Number(v.ure_na_dan),
      nadomestekId: (v.nadomestek_id as string | null) ?? null,
      aktivna: v.aktivna === true,
      vrsta: v.vrsta as Oprema["vrsta"],
      kapaciteta: st(v.kapaciteta),
      enota: (v.enota as string | null) ?? null,
    }));
  }

  async shraniOpremo(v: Omit<Oprema, "id">, id?: string): Promise<string> {
    const polja = [v.ime, v.ureNaDan, v.nadomestekId, v.aktivna, v.vrsta ?? "ozko_grlo", v.kapaciteta ?? null, v.enota ?? null];
    if (id) {
      await this.db.q("update oprema set ime = $1, ure_na_dan = $2, nadomestek_id = $3, aktivna = $4, vrsta = $5, kapaciteta = $6, enota = $7 where id = $8", [...polja, id]);
      return id;
    }
    const [n] = await this.db.q("insert into oprema (ime, ure_na_dan, nadomestek_id, aktivna, vrsta, kapaciteta, enota) values ($1,$2,$3,$4,$5,$6,$7) returning id", polja);
    return n.id as string;
  }

  // --- Delovne vloge in urnik ---------------------------------------------

  async seznamVlog(): Promise<DelovnaVloga[]> {
    return (await this.db.q("select * from delovne_vloge order by ustvarjeno, id")).map((v) => ({
      id: v.id as string,
      ime: v.ime as string,
      aktivna: v.aktivna === true,
    }));
  }

  private async preveriImeVloge(ime: string, razen: string | null): Promise<string> {
    const t = ime.trim();
    if (!t) throw new Error("Ime vloge je obvezno.");
    const kljuc = t.toLocaleLowerCase("sl");
    if ((await this.seznamVlog()).some((x) => x.id !== razen && x.ime.toLocaleLowerCase("sl") === kljuc))
      throw new Error(`Vloga »${t}« že obstaja.`);
    return t;
  }

  async dodajVlogo(ime: string): Promise<DelovnaVloga> {
    const [v] = await this.db.q("insert into delovne_vloge (ime) values ($1) returning id, ime", [
      await this.preveriImeVloge(ime, null),
    ]);
    return { id: v.id as string, ime: v.ime as string, aktivna: true };
  }

  async posodobiVlogo(id: string, v: { ime?: string; aktivna?: boolean }) {
    if (v.ime !== undefined)
      await this.db.q("update delovne_vloge set ime = $1 where id = $2", [await this.preveriImeVloge(v.ime, id), id]);
    if (v.aktivna !== undefined) await this.db.q("update delovne_vloge set aktivna = $1 where id = $2", [v.aktivna, id]);
  }

  async seznamUrnikov(): Promise<Urnik[]> {
    return (await this.db.q("select * from urniki where aktiven order by ustvarjeno")).map((v) => ({
      id: v.id as string,
      uporabnikId: (v.uporabnik_id as string | null) ?? null,
      vlogaId: (v.vloga_id as string | null) ?? null,
      dnevi: v.dnevi as number[],
      od: (v.od_ure as string | null) ?? null,
      do_: (v.do_ure as string | null) ?? null,
    }));
  }

  async dodajUrnik(v: Omit<Urnik, "id">) {
    const [r] = await this.db.q(
      "insert into urniki (uporabnik_id, vloga_id, dnevi, od_ure, do_ure) values ($1,$2,$3::jsonb,$4,$5) returning id",
      [v.uporabnikId, v.vlogaId, js(v.dnevi), v.od, v.do_],
    );
    return r.id as string;
  }

  async arhivirajUrnik(id: string) {
    await this.db.q("update urniki set aktiven = false where id = $1", [id]);
  }

  async seznamOdsotnosti(od: string): Promise<Odsotnost[]> {
    return (
      await this.db.q(
        `select *, to_char(od, 'YYYY-MM-DD') as od_b, to_char(do_dne, 'YYYY-MM-DD') as do_b
         from odsotnosti where not preklicano and do_dne >= $1::date order by od, vneseno`,
        [od],
      )
    ).map((v) => ({
      id: v.id as string,
      uporabnikId: v.uporabnik_id as string,
      od: v.od_b as string,
      do_: v.do_b as string,
      vrsta: v.vrsta as VrstaOdsotnosti,
    }));
  }

  async dodajOdsotnost(v: Omit<Odsotnost, "id"> & { vneselId: string }) {
    const [r] = await this.db.q(
      "insert into odsotnosti (uporabnik_id, od, do_dne, vrsta, vnesel_id) values ($1,$2::date,$3::date,$4,$5) returning id",
      [v.uporabnikId, v.od, v.do_, v.vrsta, v.vneselId],
    );
    return r.id as string;
  }

  async prekliciOdsotnost(id: string) {
    await this.db.q("update odsotnosti set preklicano = true where id = $1", [id]);
  }

  async seznamZaprtij(od: string): Promise<Zaprtje[]> {
    return (
      await this.db.q(
        `select *, to_char(od, 'YYYY-MM-DD') as od_b, to_char(do_dne, 'YYYY-MM-DD') as do_b
         from zaprtja where not preklicano and do_dne >= $1::date order by od, vneseno`,
        [od],
      )
    ).map((v) => ({
      id: v.id as string,
      od: v.od_b as string,
      do_: v.do_b as string,
      vrsta: v.vrsta as VrstaZaprtja,
      opis: v.opis as string,
    }));
  }

  async dodajZaprtje(v: Omit<Zaprtje, "id"> & { vneselId: string }) {
    const [r] = await this.db.q(
      "insert into zaprtja (od, do_dne, vrsta, opis, vnesel_id) values ($1::date,$2::date,$3,$4,$5) returning id",
      [v.od, v.do_, v.vrsta, v.opis, v.vneselId],
    );
    return r.id as string;
  }

  async prekliciZaprtje(id: string) {
    await this.db.q("update zaprtja set preklicano = true where id = $1", [id]);
  }

  async dodajTezavo(v: NovaTezava) {
    const [r] = await this.db.q(
      `insert into tezave (uporabnik_id, opis, zaslon, element, element_pot, naprava, velikost, jezik, razlicica, napake)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::text::jsonb) returning id`, // ::text: sicer postgres.js niz še enkrat zavije v JSON
      [v.uporabnikId, v.opis, v.zaslon, v.element, v.elementPot, v.naprava, v.velikost, v.jezik, v.razlicica, JSON.stringify(v.napake)],
    );
    return r.id as string;
  }

  async dodajNapako(v: NovaNapaka) {
    const [r] = await this.db.q(
      "insert into napake (uporabnik_id, zaslon, sporocilo, naprava, velikost, razlicica) values ($1,$2,$3,$4,$5,$6) returning id",
      [v.uporabnikId, v.zaslon, v.sporocilo, v.naprava, v.velikost, v.razlicica],
    );
    return r.id as string;
  }

  async odprteNapake(): Promise<Napaka[]> {
    return (await this.db.q("select * from napake where reseno is null order by cas")).map((v) => ({
      id: v.id as string,
      cas: new Date(v.cas as string | Date).toISOString(),
      uporabnikId: v.uporabnik_id as string,
      zaslon: v.zaslon as string,
      sporocilo: v.sporocilo as string,
      naprava: v.naprava as string,
      velikost: v.velikost as string,
      razlicica: v.razlicica as string,
    }));
  }

  async odprteTezave(): Promise<Tezava[]> {
    return (await this.db.q("select * from tezave where reseno is null order by cas")).map((v) => ({
      id: v.id as string,
      cas: new Date(v.cas as string | Date).toISOString(),
      uporabnikId: v.uporabnik_id as string,
      opis: v.opis as string,
      zaslon: v.zaslon as string,
      element: v.element as string | null,
      elementPot: v.element_pot as string | null,
      naprava: v.naprava as string,
      velikost: v.velikost as string,
      jezik: v.jezik as string,
      razlicica: v.razlicica as string,
      napake: v.napake as string[],
    }));
  }

  // --- Omejitev poskusov prijave -------------------------------------------

  async prijavaZaklenjenaDo(kljuc: string, zdaj = Date.now()) {
    const [v] = await this.db.q<{ zaklenjeno_do: string | Date | null }>(
      "select zaklenjeno_do from prijava_poskusi where kljuc = $1",
      [kljuc],
    );
    const do_ = ms(v?.zaklenjeno_do);
    return do_ !== null && do_ > zdaj ? new Date(do_).toISOString() : null;
  }

  async rezervirajPoskusPrijave(kljuc: string, zdaj = Date.now()) {
    // Eno samo stavek: ob sočasnih poskusih vrstico zaklene baza, zato jih je največ 5 pred zaklepom.
    const n = `(case when t.zaklenjeno_do < $2::timestamptz - make_interval(hours => $4::int) then 1 else t.napacni + 1 end)`;
    const [v] = await this.db.q<{ napacni: number; zaklenjeno_do: string | Date | null }>(
      `insert into prijava_poskusi as t (kljuc, napacni, zaklenjeno_do) values ($1, 1, null)
       on conflict (kljuc) do update set
         napacni = ${n},
         zaklenjeno_do = case when ${n} >= ${MAKS_NAPACNIH_PRIJAV}
           then $2::timestamptz + make_interval(mins => least($3::int, power(2, least(${n} - ${MAKS_NAPACNIH_PRIJAV}, 10))::int))
           else null end
       where t.zaklenjeno_do is null or t.zaklenjeno_do <= $2::timestamptz
       returning napacni, zaklenjeno_do`,
      [kljuc, iso(zdaj), NAJDALJSI_ZAKLEP_PRIJAVE_MIN, POZABI_ZAKLEP_PRIJAVE_UR],
    );
    if (!v) return null;
    const do_ = ms(v.zaklenjeno_do);
    return { napacni: Number(v.napacni), zaklenjenoDo: do_ === null ? null : new Date(do_).toISOString() };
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
      await this.db.q("select id, stevilka, ime, kategorija, skupina, shranjevanje, aktiven, prevodi from recepti order by stevilka nulls last, ime")
    ).map((v) => ({
      id: v.id as string,
      stevilka: st(v.stevilka),
      ime: v.ime as string,
      kategorija: (v.kategorija as string | null) ?? null,
      skupina: (v.skupina as string | null) ?? null,
      shranjevanje: (v.shranjevanje as string | null) ?? null,
      aktiven: v.aktiven === true,
      prevodi: (v.prevodi as ReceptPovzetek["prevodi"]) ?? {},
    }));
  }

  async receptPoId(id: string): Promise<Recept | null> {
    if (!jeUuid(id)) return null;
    return (await this.receptiPoIdih([id])).get(id) ?? null;
  }

  async receptiPoIdih(ids: readonly string[]): Promise<Map<string, Recept>> {
    const vsi = [...new Set(ids)];
    const izid = new Map<string, Recept>();
    if (!vsi.length) return izid;
    const vIds = "(select (jsonb_array_elements_text($1::jsonb))::uuid)";
    const vse = (t: string, red = "vrstni_red") =>
      this.db.q(`select * from ${t} where recept_id in ${vIds} order by ${red}`, [vsi]);
    const [recepti, sestavine, pripomocki, kkt, embalaza, koraki, korakiKkt] = await Promise.all([
      this.db.q(`select * from recepti where id in ${vIds}`, [vsi]),
      vse("sestavine"),
      vse("pripomocki"),
      vse("kkt_pred_zacetkom"),
      vse("embalaza", "prioriteta"),
      vse("koraki"),
      this.db.q(
        `select kk.* from koraki_kkt kk join koraki k on k.id = kk.korak_id
         where k.recept_id in ${vIds} order by kk.vrstni_red`,
        [vsi],
      ),
    ]);
    const po = (vrstice: Vrstica[], kljuc: string) => {
      const m = new Map<string, Vrstica[]>();
      for (const v of vrstice) {
        const k = v[kljuc] as string;
        const s = m.get(k);
        if (s) s.push(v);
        else m.set(k, [v]);
      }
      return m;
    };
    const [pSestavine, pPripomocki, pKkt, pEmbalaza, pKoraki] = [sestavine, pripomocki, kkt, embalaza, koraki].map(
      (v) => po(v, "recept_id"),
    );
    const pKorakiKkt = po(korakiKkt, "korak_id");
    for (const r of recepti) {
      const id = r.id as string;
      izid.set(id, this.vRecept(r, {
        sestavine: pSestavine.get(id) ?? [],
        pripomocki: pPripomocki.get(id) ?? [],
        kkt: pKkt.get(id) ?? [],
        embalaza: pEmbalaza.get(id) ?? [],
        koraki: pKoraki.get(id) ?? [],
        korakiKkt: pKorakiKkt,
      }));
    }
    return izid;
  }

  private vRecept(
    r: Vrstica,
    d: {
      sestavine: Vrstica[]; pripomocki: Vrstica[]; kkt: Vrstica[]; embalaza: Vrstica[]; koraki: Vrstica[];
      korakiKkt: Map<string, Vrstica[]>;
    },
  ): Recept {
    const { sestavine, pripomocki, kkt, embalaza, koraki, korakiKkt } = d;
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
      lastnikVlogaId: (r.lastnik_vloga_id as string | null) ?? null,
      skladisce: (r.skladisce as ReceptVsebina["skladisce"]) ?? null,
      vrstaNaloge: (r.vrsta_naloge as ReceptVsebina["vrstaNaloge"]) ?? null,
      sarzaMinKg: st(r.sarza_min_kg),
      sarzaMaxKg: st(r.sarza_max_kg),
      najzgodnejeDan: st(r.najzgodneje_dan),
      skupina: (r.skupina as string | null) ?? null,
      sestavine: sestavine.map((s) => ({
        ...(s.skupina ? { skupina: s.skupina as string } : {}),
        ...(s.korak_kljuc ? { korakKljuc: s.korak_kljuc as string } : {}),
        kljuc: s.kljuc as string,
        surovinaId: (s.surovina_id as string | null) ?? null,
        ime: s.ime as string,
        kolicinaG: Number(s.kolicina_g),
        ...(s.enota === "kos" ? { enota: "kos" as const } : {}),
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
        ...(e.korak_kljuc ? { korakKljuc: e.korak_kljuc as string } : {}),
        ...(e.kosov ? { kosov: Number(e.kosov) } : {}),
        ...(e.v_skatli ? { vSkatli: Number(e.v_skatli) } : {}),
        material: (e.material as Embalaza["material"]) ?? [],
      })),
      koraki: koraki.map((k) => {
        const preverjanja = korakiKkt.get(k.id as string) ?? [];
        return {
          id: k.id as string,
          faza: k.faza as Faza,
          besedilo: k.besedilo as string,
          pogoj: (k.pogoj as string | null) ?? null,
          timerMin: st(k.timer_min),
          videoUrl: (k.video_url as string | null) ?? null,
          stdCasMin: st(k.std_cas_min),
          opremaId: (k.oprema_id as string | null) ?? null,
          opremaMin: st(k.oprema_min),
          kljuc: (k.kljuc as string | null) ?? (k.id as string),
          tip: k.tip as TipKoraka,
          minOseb: Number(k.min_oseb),
          skaliranje: k.skaliranje as Skaliranje,
          opremaKolicina: st(k.oprema_kolicina),
          predTem: JSON.parse(k.pred_tem as string) as string[],
          vzporedno: JSON.parse(k.vzporedno as string) as string[],
          cakanjeDlje: k.cakanje_dlje === true,
          kkt: preverjanja.map((x) => x.besedilo as string),
          ...mejeIzVrstic(preverjanja),
        };
      }),
    };
  }

  async shraniRecept(v: ReceptVsebina, spremenilId: string | null, id?: string) {
    if (!v.ime.trim()) throw new Error("Ime recepta je obvezno.");
    if (!(v.osnovnaSarzaG > 0)) throw new Error("Osnovni batch mora biti večji od 0.");
    const rid = await this.db.transakcija(async (t) => {
      const polja = [
        v.stevilka, v.ime.trim(), v.kategorija, v.osnovnaSarzaG, v.izgubePct, v.rokUporabeDni,
        v.shranjevanje, v.alergeni, v.stdCasPripravaMin, v.stdCasDeloMin,
        v.stdCasPospravljanjeMin, v.aktiven, v.prevodi ?? {},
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
      await t.q(
        `update recepti set lastnik_vloga_id = $1, skladisce = $2, vrsta_naloge = $3, sarza_min_kg = $4,
         sarza_max_kg = $5, najzgodneje_dan = $6, skupina = $7 where id = $8`,
        [
          v.lastnikVlogaId ?? null, v.skladisce ?? null, v.vrstaNaloge ?? null, v.sarzaMinKg ?? null,
          v.sarzaMaxKg ?? null, v.najzgodnejeDan ?? null, v.skupina ?? null, rid,
        ],
      );
      for (const [i, s] of v.sestavine.entries())
        await t.q(
          "insert into sestavine (recept_id, kljuc, surovina_id, ime, kolicina_g, vrstni_red, skupina, korak_kljuc, enota) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
          [rid, s.kljuc, s.surovinaId ?? null, s.ime, s.kolicinaG, i, s.skupina ?? null, s.korakKljuc ?? null, s.enota ?? "g"],
        );
      for (const [i, p] of v.pripomocki.entries())
        await t.q("insert into pripomocki (recept_id, ime, vrstni_red) values ($1,$2,$3)", [rid, p, i]);
      for (const [i, k] of v.kktPredZacetkom.entries())
        await t.q("insert into kkt_pred_zacetkom (recept_id, besedilo, vrstni_red) values ($1,$2,$3)", [rid, k, i]);
      for (const e of v.embalaza)
        await t.q(
          "insert into embalaza (recept_id, kljuc, ime, vsebina_g, kupec, prioriteta, nalepka, material, korak_kljuc, kosov, v_skatli) values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11)",
          [rid, e.kljuc, e.ime, e.vsebinaG, e.kupec, e.prioriteta, e.nalepka, js(e.material ?? []), e.korakKljuc ?? null, e.kosov ?? null, e.vSkatli ?? null],
        );
      for (const [i, k] of v.koraki.entries()) {
        const [kr] = await t.q(
          `insert into koraki (recept_id, vrstni_red, faza, besedilo, pogoj, timer_min, video_url, std_cas_min, oprema_id, oprema_min, kljuc, tip, min_oseb, skaliranje, oprema_kolicina, pred_tem, vzporedno, cakanje_dlje)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) returning id`,
          [rid, i, k.faza, k.besedilo, k.pogoj, k.timerMin, k.videoUrl, k.stdCasMin, k.opremaId ?? null, k.opremaMin ?? null,
            k.kljuc ?? null, k.tip ?? "aktivno", k.minOseb ?? 1, k.skaliranje ?? "fiksno", k.opremaKolicina ?? null,
            JSON.stringify(k.predTem ?? []), JSON.stringify(k.vzporedno ?? []), !!k.cakanjeDlje],
        );
        for (const [j, b] of k.kkt.entries())
          await t.q(
            "insert into koraki_kkt (korak_id, besedilo, vrstni_red, enota, meja_min, meja_max) values ($1,$2,$3,$4,$5,$6)",
            [kr.id, b, j, k.kktMeje?.[j]?.enota ?? null, k.kktMeje?.[j]?.min ?? null, k.kktMeje?.[j]?.max ?? null],
          );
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
        [rid, verzija, posnetek, spremenilId],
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
    if (!v) return null;
    const vsebina = v.vsebina as ReceptVsebina;
    // Embalaža, vpisana naravnost v tabelo, v posnetku verzije manjka; brez nje bi bile količine po embalaži 0.
    if (!vsebina.embalaza?.length) vsebina.embalaza = (await this.receptPoId(receptId))?.embalaza ?? [];
    return vsebina;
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
      `insert into surovine (ime, enota, kategorija, alergeni, opomba, prevodi, vrsta, pakiranje)
       values ($1, $2, $3, array(select jsonb_array_elements_text($4::jsonb)), $5, $6::jsonb, $7, $8) returning *`,
      [v.ime.trim(), v.enota, v.kategorija, v.alergeni, v.opomba, v.prevodi ?? {}, v.vrsta ?? "surovina", v.pakiranje ?? null],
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
       opomba=$5, prevodi=$6::jsonb, aktivna=$7, vrsta=$8, pakiranje=$9 where id=$10 returning *`,
      [
        zdaj.ime.trim(), zdaj.enota, zdaj.kategorija, zdaj.alergeni, zdaj.opomba,
        zdaj.prevodi, zdaj.aktivna, zdaj.vrsta, zdaj.pakiranje, id,
      ],
    );
    return vSurovino(r);
  }

  // --- Tedenski seznam surovin ---------------------------------------------

  async zalogaVnosi(): Promise<ZalogaVnos[]> {
    return (await this.db.q("select * from zaloga_vnosi order by cas, zap")).map((v) => ({
      cas: new Date(v.cas as string | Date).getTime(),
      vrsta: v.vrsta as ZalogaVnos["vrsta"],
      surovine: v.surovine as ZalogaVnos["surovine"],
      izdelki: v.izdelki as ZalogaVnos["izdelki"],
      potrditevId: (v.potrditev_id as string | null) ?? null,
    }));
  }

  async shraniZalogaVnos(v: ZalogaVnos, uporabnikId: string) {
    // ::text: sicer postgres.js niz še enkrat zavije v JSON
    const r = await this.db.q(
      `insert into zaloga_vnosi (vrsta, cas, surovine, izdelki, potrditev_id, vnesel_id)
       values ($1, $2, $3::text::jsonb, $4::text::jsonb, $5, $6) on conflict (potrditev_id) do nothing returning id`,
      [v.vrsta, new Date(v.cas).toISOString(), JSON.stringify(v.surovine), JSON.stringify(v.izdelki), v.potrditevId, uporabnikId],
    );
    return r.length > 0;
  }

  async cilji(): Promise<CiljZaloge[]> {
    const vStevilo = (x: unknown) => (x == null ? null : Number(x)); // numeric pride kot niz
    return (
      await this.db.q(
        `select * from (select distinct on (recept_id, embalaza_kljuc) * from cilji_zaloge
         order by recept_id, embalaza_kljuc, zap desc) c order by zap`,
      )
    ).map((v) => ({
      receptId: v.recept_id as string,
      embalazaKljuc: v.embalaza_kljuc as string,
      cilj: Number(v.cilj),
      minimum: Number(v.minimum),
      poraba: vStevilo(v.poraba),
      zavrnjenoPovprecje: vStevilo(v.zavrnjeno_povprecje),
    }));
  }

  async shraniCilj(c: CiljZaloge, uporabnikId: string) {
    await this.db.q(
      `insert into cilji_zaloge (recept_id, embalaza_kljuc, cilj, minimum, poraba, zavrnjeno_povprecje, vnesel_id)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [c.receptId, c.embalazaKljuc, c.cilj, c.minimum, c.poraba, c.zavrnjenoPovprecje, uporabnikId],
    );
  }

  private static vPotrditev(v: Vrstica): PotrditevTedna {
    return {
      id: v.id as string,
      teden: PostgresPodatki.datum(v.teden)!,
      podpis: v.podpis as string,
      posnetek: v.posnetek,
      potrdil: (v.potrdil_ime as string | null) ?? null,
      potrjeno: new Date(v.potrjeno as string | Date).toISOString(),
    };
  }

  async potrdiTeden(v: { teden: string; podpis: string; posnetek: unknown; potrdilId: string }) {
    const [r] = await this.db.q(
      "insert into plan_potrditve (teden, podpis, posnetek, potrdil_id) values ($1,$2,$3::jsonb,$4) returning id",
      [v.teden, v.podpis, js(v.posnetek), v.potrdilId],
    );
    const [p] = await this.db.q(
      "select p.*, u.ime as potrdil_ime from plan_potrditve p left join uporabniki u on u.id = p.potrdil_id where p.id = $1",
      [r.id],
    );
    return PostgresPodatki.vPotrditev(p);
  }

  async potrditveTedna(teden: string) {
    return (
      await this.db.q(
        "select p.*, u.ime as potrdil_ime from plan_potrditve p left join uporabniki u on u.id = p.potrdil_id where p.teden = $1 order by p.zap desc",
        [teden],
      )
    ).map(PostgresPodatki.vPotrditev);
  }

  async osnutek(teden: string): Promise<Osnutek | null> {
    const [v] = await this.db.q("select * from plan_osnutki where teden = $1 order by zap desc limit 1", [teden]);
    return v
      ? {
          id: v.id as string,
          teden: PostgresPodatki.datum(v.teden)!,
          naloge: v.vsebina as OsnutekNaloga[],
          ustvarjeno: new Date(v.ustvarjeno as string | Date).toISOString(),
          potrjeno: v.potrjeno ? new Date(v.potrjeno as string | Date).toISOString() : null,
        }
      : null;
  }

  async dodajOsnutek(teden: string, naloge: OsnutekNaloga[], uporabnikId: string) {
    await this.db.q("insert into plan_osnutki (teden, vsebina, ustvaril_id) values ($1,$2::jsonb,$3)", [teden, js(naloge), uporabnikId]);
  }

  async posodobiOsnutek(id: string, naloge: OsnutekNaloga[]) {
    return (await this.db.q("update plan_osnutki set vsebina = $1::jsonb where id = $2 and potrjeno is null returning id", [js(naloge), id])).length === 1;
  }

  async potrdiOsnutek(id: string, uporabnikId: string) {
    return (await this.db.q("update plan_osnutki set potrjeno = now(), potrdil_id = $1 where id = $2 and potrjeno is null returning id", [uporabnikId, id])).length === 1;
  }

  // --- Naročila strank in izdaje -------------------------------------------

  private static readonly NAROCILA_SQL = `select n.*, u.ime as ustvaril_ime,
    coalesce((select sum(i.kolicina) from izdaje i where i.narocilo_id = n.id and i.storno_od is null), 0)
    + coalesce((select sum(s.kolicina) from izdaje s join izdaje o on o.id = s.storno_od where o.narocilo_id = n.id), 0) as izdano
    from narocila_kupcev n left join uporabniki u on u.id = n.ustvaril_id`;

  private static datum(x: unknown): string | null {
    if (x === null || x === undefined) return null;
    return typeof x === "string" ? x.slice(0, 10) : new Date(x as Date).toISOString().slice(0, 10);
  }

  private static vNarocilo(v: Vrstica): NarociloKupca {
    return {
      id: v.id as string,
      kupecId: v.kupec_id as string,
      receptId: v.recept_id as string,
      embalazaKljuc: v.embalaza_kljuc as string,
      kolicina: Number(v.kolicina),
      rok: PostgresPodatki.datum(v.rok),
      opomba: (v.opomba as string | null) ?? null,
      status: v.status as StatusNarocila,
      ustvaril: (v.ustvaril_ime as string | null) ?? null,
      ustvarjeno: new Date(v.ustvarjeno as string | Date).toISOString(),
      izdano: Number(v.izdano),
    };
  }

  async seznamNarocil() {
    return (await this.db.q(`${PostgresPodatki.NAROCILA_SQL} order by n.ustvarjeno desc`)).map(PostgresPodatki.vNarocilo);
  }

  async dodajNarocilo(v: {
    kupecId: string; receptId: string; embalazaKljuc: string; kolicina: number;
    rok: string | null; opomba: string | null; ustvarilId: string;
  }) {
    const [r] = await this.db.q(
      `insert into narocila_kupcev (kupec_id, recept_id, embalaza_kljuc, kolicina, rok, opomba, ustvaril_id)
       values ($1,$2,$3,$4,$5,$6,$7) returning id`,
      [v.kupecId, v.receptId, v.embalazaKljuc, v.kolicina, v.rok, v.opomba, v.ustvarilId],
    );
    return PostgresPodatki.vNarocilo((await this.db.q(`${PostgresPodatki.NAROCILA_SQL} where n.id = $1`, [r.id]))[0]);
  }

  async nastaviStatusNarocila(id: string, status: StatusNarocila) {
    const r = await this.db.q("update narocila_kupcev set status = $1 where id = $2 returning id", [status, id]);
    if (!r.length) throw new Error("Naročilo ne obstaja.");
    return PostgresPodatki.vNarocilo((await this.db.q(`${PostgresPodatki.NAROCILA_SQL} where n.id = $1`, [id]))[0]);
  }

  private static readonly IZDAJE_SQL = `select i.*, u.ime as vnesel_ime from izdaje i left join uporabniki u on u.id = i.vnesel_id`;

  private static vIzdajo(v: Vrstica): Izdaja {
    return {
      id: v.id as string,
      kupecId: v.kupec_id as string,
      receptId: v.recept_id as string,
      embalazaKljuc: v.embalaza_kljuc as string,
      kolicina: Number(v.kolicina),
      datum: PostgresPodatki.datum(v.datum)!,
      narociloId: (v.narocilo_id as string | null) ?? null,
      stornoOd: (v.storno_od as string | null) ?? null,
      opomba: (v.opomba as string | null) ?? null,
      vnesel: (v.vnesel_ime as string | null) ?? null,
      vneseno: new Date(v.vneseno as string | Date).toISOString(),
    };
  }

  async seznamIzdaj() {
    return (await this.db.q(`${PostgresPodatki.IZDAJE_SQL} order by i.datum desc, i.zap desc`)).map(PostgresPodatki.vIzdajo);
  }

  private async vstaviIzdajo(v: {
    kupecId: string; receptId: string; embalazaKljuc: string; kolicina: number; datum: string;
    narociloId: string | null; stornoOd: string | null; opomba: string | null; vneselId: string;
  }) {
    const [r] = await this.db.q(
      `insert into izdaje (kupec_id, recept_id, embalaza_kljuc, kolicina, datum, narocilo_id, storno_od, opomba, vnesel_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
      [v.kupecId, v.receptId, v.embalazaKljuc, v.kolicina, v.datum, v.narociloId, v.stornoOd, v.opomba, v.vneselId],
    );
    return PostgresPodatki.vIzdajo((await this.db.q(`${PostgresPodatki.IZDAJE_SQL} where i.id = $1`, [r.id]))[0]);
  }

  async dodajIzdajo(v: {
    kupecId: string; receptId: string; embalazaKljuc: string; kolicina: number; datum: string;
    narociloId: string | null; opomba: string | null; vneselId: string;
  }) {
    return this.vstaviIzdajo({ ...v, stornoOd: null });
  }

  async stornirajIzdajo(id: string, vneselId: string) {
    const [o] = await this.db.q("select * from izdaje where id = $1", [id]);
    if (!o) throw new Error("Izdaja ne obstaja.");
    if (o.storno_od) throw new Error("Storno vnosa ni mogoče stornirati.");
    if ((await this.db.q("select 1 from izdaje where storno_od = $1", [id])).length) throw new Error("Izdaja je že stornirana.");
    return this.vstaviIzdajo({
      kupecId: o.kupec_id as string,
      receptId: o.recept_id as string,
      embalazaKljuc: o.embalaza_kljuc as string,
      kolicina: -Number(o.kolicina),
      datum: PostgresPodatki.datum(o.datum)!,
      narociloId: (o.narocilo_id as string | null) ?? null,
      stornoOd: id,
      opomba: null,
      vneselId,
    });
  }

  // --- Kupci in ceniki -----------------------------------------------------

  async seznamKupcev() {
    return (await this.db.q("select * from kupci"))
      .map((v): Kupec => ({ id: v.id as string, ime: v.ime as string, opomba: (v.opomba as string | null) ?? null, aktiven: v.aktiven === true }))
      .sort((a, b) => a.ime.localeCompare(b.ime, "sl"));
  }

  private async obstajaKupec(ime: string, razen: string | null) {
    const kljuc = ime.trim().toLocaleLowerCase("sl");
    return (await this.seznamKupcev()).some((k) => k.id !== razen && k.ime.toLocaleLowerCase("sl") === kljuc);
  }

  async dodajKupca(v: { ime: string; opomba: string | null }) {
    const ime = v.ime.trim();
    if (!ime) throw new Error("Ime kupca je obvezno.");
    if (await this.obstajaKupec(ime, null)) throw new Error(`Kupec »${ime}« že obstaja.`);
    const [r] = await this.db.q("insert into kupci (ime, opomba) values ($1, $2) returning *", [ime, v.opomba]);
    return { id: r.id as string, ime: r.ime as string, opomba: (r.opomba as string | null) ?? null, aktiven: r.aktiven === true };
  }

  async posodobiKupca(id: string, v: { ime?: string; opomba?: string | null; aktiven?: boolean }) {
    const o = (await this.seznamKupcev()).find((k) => k.id === id);
    if (!o) throw new Error("Kupec ne obstaja.");
    const zdaj = { ...o, ...v };
    if (!zdaj.ime.trim()) throw new Error("Ime kupca je obvezno.");
    if (await this.obstajaKupec(zdaj.ime, id)) throw new Error(`Kupec »${zdaj.ime.trim()}« že obstaja.`);
    const [r] = await this.db.q("update kupci set ime=$1, opomba=$2, aktiven=$3 where id=$4 returning *", [
      zdaj.ime.trim(), zdaj.opomba, zdaj.aktiven, id,
    ]);
    return { id: r.id as string, ime: r.ime as string, opomba: (r.opomba as string | null) ?? null, aktiven: r.aktiven === true };
  }

  private static readonly CENIK_SQL = `select c.*, u.ime as vnesel_ime from ceniki c left join uporabniki u on u.id = c.vnesel_id`;

  private static vCenik(v: Vrstica): CenikVnos {
    return {
      id: v.id as string,
      kupecId: (v.kupec_id as string | null) ?? null,
      receptId: v.recept_id as string,
      embalazaKljuc: v.embalaza_kljuc as string,
      cenaEur: Number(v.cena_eur),
      veljaOd: typeof v.velja_od === "string" ? v.velja_od.slice(0, 10) : new Date(v.velja_od as Date).toISOString().slice(0, 10),
      kajCe: v.kaj_ce === true,
      vnesel: (v.vnesel_ime as string | null) ?? null,
      vneseno: new Date(v.vneseno as string | Date).toISOString(),
    };
  }

  async cenikVnosi() {
    return (await this.db.q(`${PostgresPodatki.CENIK_SQL} order by c.velja_od desc, c.vneseno desc`)).map(PostgresPodatki.vCenik);
  }

  async dodajCenikVnos(v: {
    kupecId: string | null;
    receptId: string;
    embalazaKljuc: string;
    cenaEur: number;
    veljaOd: string;
    kajCe: boolean;
    vneselId: string;
  }) {
    if (v.kajCe === (v.kupecId !== null)) throw new Error("»Kaj če« cena nima kupca, navadna cena ga mora imeti.");
    const [r] = await this.db.q(
      `insert into ceniki (kupec_id, recept_id, embalaza_kljuc, cena_eur, velja_od, kaj_ce, vnesel_id)
       values ($1,$2,$3,$4,$5,$6,$7) returning id`,
      [v.kupecId, v.receptId, v.embalazaKljuc, v.cenaEur, v.veljaOd, v.kajCe, v.vneselId],
    );
    return PostgresPodatki.vCenik((await this.db.q(`${PostgresPodatki.CENIK_SQL} where c.id = $1`, [r.id]))[0]);
  }

  async shraniPosnetekStroska(izvedbaId: string, strosek: unknown, izracunalId: string | null) {
    await this.db.q("insert into izvedbe_stroski (izvedba_id, izracunano, strosek, izracunal_id) values ($1, clock_timestamp(), $2::jsonb, $3)", [
      izvedbaId,
      js(strosek),
      izracunalId,
    ]);
  }

  async posnetkiStroskov(izvedbaIds: string[]) {
    const rezultat: Record<string, PosnetekStroska> = {};
    if (!izvedbaIds.length) return rezultat;
    const vrstice = await this.db.q(
      `select izvedba_id, izracunano, strosek from izvedbe_stroski
       where izvedba_id = any(array(select jsonb_array_elements_text($1::jsonb)::uuid))
       order by izracunano asc, zap asc`,
      [js(izvedbaIds)],
    );
    for (const v of vrstice) {
      rezultat[v.izvedba_id as string] = {
        izvedbaId: v.izvedba_id as string,
        izracunano: new Date(v.izracunano as string | Date).toISOString(),
        strosek: v.strosek,
      };
    }
    return rezultat;
  }

  async nastavitve(): Promise<Nastavitve> {
    const v = new Map((await this.db.q("select kljuc, vrednost from nastavitve")).map((x) => [x.kljuc, x.vrednost]));
    return {
      urnaPostavkaEur: Number(v.get("urna_postavka_eur") ?? 0),
      rezijaPct: Number(v.get("rezija_pct") ?? 0),
      embalazaPavsalEur: Number(v.get("embalaza_pavsal_eur") ?? 0),
      ciscenjeMin: Number(v.get("ciscenje_min") ?? 5),
      opozoriloRokDni: Number(v.get("opozorilo_rok_dni") ?? 2),
      maxUrNaDan: Number(v.get("max_ur_na_dan") ?? 6),
      mejaSkupineDni: Number(v.get("meja_skupine_dni") ?? 5),
      delovniDnevi: JSON.parse((v.get("delovni_dnevi") as string) ?? "[1,2,3,4,5]"),
      javiTezavo: v.get("javi_tezavo") !== "ne",
      cikel: v.get("cikel") ? JSON.parse(v.get("cikel") as string) : null,
      nabava: v.get("nabava") ? JSON.parse(v.get("nabava") as string) : undefined,
    };
  }

  async shraniNastavitve(n: Nastavitve, uporabnikId: string) {
    for (const [kljuc, vrednost] of [
      ["urna_postavka_eur", String(n.urnaPostavkaEur)],
      ["rezija_pct", String(n.rezijaPct)],
      ...(n.embalazaPavsalEur === undefined ? [] : [["embalaza_pavsal_eur", String(n.embalazaPavsalEur)]]),
      ...(n.ciscenjeMin === undefined ? [] : [["ciscenje_min", String(n.ciscenjeMin)]]),
      ...(n.opozoriloRokDni === undefined ? [] : [["opozorilo_rok_dni", String(n.opozoriloRokDni)]]),
      ...(n.maxUrNaDan === undefined ? [] : [["max_ur_na_dan", String(n.maxUrNaDan)]]),
      ...(n.mejaSkupineDni === undefined ? [] : [["meja_skupine_dni", String(n.mejaSkupineDni)]]),
      ...(n.delovniDnevi === undefined ? [] : [["delovni_dnevi", JSON.stringify(n.delovniDnevi)]]),
      ...(n.javiTezavo === undefined ? [] : [["javi_tezavo", n.javiTezavo ? "da" : "ne"]]),
      ...(n.cikel === undefined ? [] : [["cikel", JSON.stringify(n.cikel)]]),
      ...(n.nabava === undefined ? [] : [["nabava", JSON.stringify(n.nabava)]]),
    ]) {
      await this.db.q(
        `insert into nastavitve (kljuc, vrednost, spremenil_id, spremenjeno) values ($1,$2,$3, now())
         on conflict (kljuc) do update set vrednost=excluded.vrednost, spremenil_id=excluded.spremenil_id, spremenjeno=now()`,
        [kljuc, vrednost, uporabnikId],
      );
    }
    return this.nastavitve();
  }

  // v tabeli nastavitve (brez migracije); "" = odstranjena
  async privzetaKolicina(receptId: string) {
    const [v] = await this.db.q("select vrednost from nastavitve where kljuc = $1", [`kolicina:${receptId}`]);
    return v?.vrednost ? (JSON.parse(v.vrednost as string) as NarociloKolicine) : null;
  }

  async shraniPrivzetoKolicino(receptId: string, narocilo: NarociloKolicine | null, uporabnikId: string) {
    await this.db.q(
      `insert into nastavitve (kljuc, vrednost, spremenil_id, spremenjeno) values ($1,$2,$3, now())
       on conflict (kljuc) do update set vrednost=excluded.vrednost, spremenil_id=excluded.spremenil_id, spremenjeno=now()`,
      [`kolicina:${receptId}`, narocilo ? JSON.stringify(narocilo) : "", uporabnikId],
    );
  }

  private static readonly CENE_SQL = `select c.*, u.ime as vnesel_ime from surovine_cene c
    left join uporabniki u on u.id = c.vnesel_id`;

  async ceneSurovin() {
    return (await this.db.q(`${PostgresPodatki.CENE_SQL} order by c.velja_od desc, c.vneseno desc`)).map(vCeno);
  }

  async dodajCenoSurovine(v: {
    surovinaId: string;
    cenaNaEnoto: number;
    veljaOd: string;
    dobavitelj: string | null;
    vneselId: string;
  }) {
    const [s] = await this.db.q("select enota from surovine where id = $1", [v.surovinaId]);
    if (!s) throw new Error("Surovina ne obstaja.");
    const kolicina = s.enota === "g" ? 1000 : 1;
    const [r] = await this.db.q(
      `insert into surovine_cene (surovina_id, cena_eur, kolicina, dobavitelj, velja_od, vnesel_id)
       values ($1,$2,$3,$4,$5,$6) returning id`,
      [v.surovinaId, Math.round(v.cenaNaEnoto * kolicina * 10000) / 10000, kolicina, v.dobavitelj, v.veljaOd, v.vneselId],
    );
    return vCeno((await this.db.q(`${PostgresPodatki.CENE_SQL} where c.id = $1`, [r.id]))[0]);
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
    if (!jeUuid(id)) return null;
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
      for (const r of v.odstopanja)
        await t.q(
          `insert into odstopanja (id, izvedba_id, uporabnik_id, korak_st, kkt, vrednost, enota, meja_min, meja_max, narobe, ukrep, cas)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::timestamptz) on conflict (id) do nothing`,
          [
            r.id, izvedbaId, v.uporabnikId, r.korakSt, r.kkt, r.vrednost, r.meja?.enota ?? null,
            r.meja?.min ?? null, r.meja?.max ?? null, r.narobe, r.ukrep, iso(r.cas),
          ],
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

  async koncanaIzvedbaNaloge(nalogaId: string) {
    const [v] = await this.db.q(
      "select * from izvedbe where plan_naloga_id = $1 and status = 'koncano' order by zacetek desc limit 1",
      [nalogaId],
    );
    return v ? vIzvedbo(v) : null;
  }

  async odprtaIzvedbaNaloge(nalogaId: string) {
    const [v] = await this.db.q(
      "select * from izvedbe where plan_naloga_id = $1 and status not in ('koncano','preklicano') order by zacetek desc limit 1",
      [nalogaId],
    );
    return v ? vIzvedbo(v) : null;
  }

  async predajIzvedbo(izvedbaId: string, uporabnikId: string) {
    await this.db.q("update izvedbe set uporabnik_id = $1 where id = $2", [uporabnikId, izvedbaId]);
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
    r.ime as recept_ime, u1.ime as prevzel_ime, u2.ime as koncal_ime,
    dv.ime as vloga_ime, u3.ime as privzeti_ime
    from plan_naloge pn
    left join recepti r on r.id = pn.recept_id
    left join uporabniki u1 on u1.id = pn.prevzel_id
    left join uporabniki u2 on u2.id = pn.koncal_id
    left join delovne_vloge dv on dv.id = pn.vloga_id
    left join uporabniki u3 on u3.id = pn.privzeti_lastnik_id`;

  async planNaloge(od: string, do_: string) {
    return (
      await this.db.q(
        `${PostgresPodatki.PLAN_SELECT} where pn.datum between $1::date and $2::date and pn.arhivirano is null order by pn.datum, pn.vrstni_red`,
        [od, do_],
      )
    ).map(vNalogo);
  }

  async planNalogaPoId(id: string) {
    if (!jeUuid(id)) return null;
    const [v] = await this.db.q(`${PostgresPodatki.PLAN_SELECT} where pn.id = $1`, [id]);
    return v ? vNalogo(v) : null;
  }

  async dodajPlanNalogo(v: NovaPlanNaloga) {
    const [r] = await this.db.q(
      `insert into plan_naloge (datum, vrstni_red, recept_id, besedilo, razdelitev, opomba, status, vloga_id, vrsta, narocilo_kupca_id)
       values ($1::date, (select coalesce(max(vrstni_red), -1) + 1 from plan_naloge where datum = $1::date),
               $2, $3, $4::jsonb, $5, 'odprto', (select lastnik_vloga_id from recepti where id = $2), $6, $7) returning id`,
      [v.datum, v.receptId, v.besedilo, js(v.narocilo), v.opomba, v.vrsta ?? null, v.narociloKupcaId ?? null],
    );
    return r.id as string;
  }

  async arhivirajPlanNalogo(id: string, uporabnikId: string) {
    await this.db.q(
      "update plan_naloge set arhivirano = now(), arhiviral_id = $2 where id = $1 and arhivirano is null",
      [id, uporabnikId],
    );
  }

  async razveljaviIzvedbeNaloge(nalogaId: string, uporabnikId: string) {
    await this.db.transakcija(async (t) => {
      const izvedbe = await t.q(
        "update izvedbe set status = 'preklicano', konec = coalesce(konec, now()) where plan_naloga_id = $1 and status <> 'preklicano' returning id",
        [nalogaId],
      );
      for (const v of izvedbe) {
        await t.q("update izvedbe_koraki set konec = now() where izvedba_id = $1 and konec is null", [v.id]);
        await t.q("update pavze set konec = now() where izvedba_id = $1 and konec is null", [v.id]);
        await t.q(
          `insert into izvedbe_dogodki (id, izvedba_id, zap_st, vrsta, podatki, cas, prejeto)
           select $1, $2::uuid, coalesce(max(zap_st), 0) + 1, 'razveljavi', $3::text::jsonb, now(), now() from izvedbe_dogodki where izvedba_id = $2::uuid`,
          [randomUUID(), v.id, JSON.stringify({ kdo: uporabnikId })],
        );
      }
    });
  }

  async prevzemiNalogo(id: string, uporabnikId: string) {
    const r = await this.db.q(
      "update plan_naloge set status='prevzeto', prevzel_id=$1, prevzel_cas=now() where id=$2 and status='odprto' and arhivirano is null returning id",
      [uporabnikId, id],
    );
    return r.length === 1;
  }

  async zakleniVrstico(tabela: "plan_naloge" | "izvedbe", id: string) {
    if (!jeUuid(id) || (tabela !== "plan_naloge" && tabela !== "izvedbe")) return false;
    return (await this.db.q(`select id from ${tabela} where id = $1 for update`, [id])).length === 1;
  }

  async posodobiNalogo(id: string, s: SpremembaNaloge) {
    if (s.status !== undefined) await this.db.q("update plan_naloge set status=$1 where id=$2", [s.status, id]);
    if (s.prevzelId !== undefined)
      await this.db.q(
        "update plan_naloge set prevzel_id=$1, prevzel_cas=case when $1::uuid is null then null else now() end where id=$2",
        [s.prevzelId, id],
      );
    if (s.privzetiLastnikId !== undefined)
      await this.db.q("update plan_naloge set privzeti_lastnik_id=$1 where id=$2", [s.privzetiLastnikId, id]);
    if (s.narocilo !== undefined)
      await this.db.q("update plan_naloge set razdelitev=$1 where id=$2", [js(s.narocilo), id]);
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

  async stetja(): Promise<Stetje[]> {
    return (await this.db.q("select stetje from plan_naloge where stetje is not null order by (stetje->>'cas')::numeric")).map((v) => v.stetje as Stetje);
  }

  async shraniStetje(nalogaId: string, stetje: Stetje) {
    const r = await this.db.q(
      "update plan_naloge set stetje = $1::jsonb where id = $2 and stetje is null returning id",
      [js(stetje), nalogaId],
    );
    return r.length === 1;
  }

  async nalogaNarocila(narociloId: string) {
    const [v] = await this.db.q(
      `${PostgresPodatki.PLAN_SELECT} where pn.narocilo_kupca_id = $1 and pn.arhivirano is null`,
      [narociloId],
    );
    return v ? vNalogo(v) : null;
  }

  async dodajFiksno(v: NovaFiksnaNaloga) {
    const [r] = await this.db.q(
      `insert into fiksne_naloge (dan_v_tednu, recept_id, besedilo, razdelitev, opomba, vrsta, teden_cikla, po_potrebi)
       values ($1, $2, $3, $4::jsonb, $5, $6, $7, $8) returning id`,
      [v.danVTednu, v.receptId, v.besedilo, js(v.narocilo), v.opomba, v.vrsta ?? null, v.tedenCikla ?? null, v.poPotrebi === true],
    );
    return r.id as string;
  }

  async urediFiksno(id: string, v: NovaFiksnaNaloga) {
    await this.db.q(
      `update fiksne_naloge set dan_v_tednu = $1, recept_id = $2, besedilo = $3, razdelitev = $4::jsonb, opomba = $5, vrsta = $6, teden_cikla = $7, po_potrebi = $8
       where id = $9`,
      [v.danVTednu, v.receptId, v.besedilo, js(v.narocilo), v.opomba, v.vrsta ?? null, v.tedenCikla ?? null, v.poPotrebi === true, id],
    );
  }

  async nastaviFiksnoAktivno(id: string, aktivna: boolean) {
    await this.db.q("update fiksne_naloge set aktivna = $1 where id = $2", [aktivna, id]);
  }

  async dodajIzFiksne(f: FiksnaNaloga, datum: string) {
    const r = await this.db.q(
      `insert into plan_naloge
       (datum, vrstni_red, recept_id, besedilo, razdelitev, opomba, status, fiksna_naloga_id, fiksna_datum, vloga_id, vrsta)
       values ($1::date, (select coalesce(max(vrstni_red), -1) + 1 from plan_naloge where datum = $1::date),
               $2, $3, $4::jsonb, $5, 'odprto', $6, $1::date, (select lastnik_vloga_id from recepti where id = $2), $7)
       on conflict (fiksna_naloga_id, fiksna_datum) where fiksna_naloga_id is not null do nothing returning id`,
      [datum, f.receptId, f.besedilo, js(f.narocilo), f.opomba, f.id, f.vrsta ?? null],
    );
    return r.length === 1;
  }

  async fiksneNaDneh(od: string, do_: string) {
    const vrstice = await this.db.q(
      `select fiksna_naloga_id, to_char(fiksna_datum, 'YYYY-MM-DD') as dan from plan_naloge
       where fiksna_naloga_id is not null and fiksna_datum between $1::date and $2::date`,
      [od, do_],
    );
    return new Set(vrstice.map((v) => `${v.fiksna_naloga_id}|${v.dan}`));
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
    const ids = vrstice.map((v) => v.id);
    const vIds = "(select (jsonb_array_elements_text($1::jsonb))::uuid)";
    const [koraki, pavze, odpisi] = await Promise.all([
      this.db.q(`select izvedba_id, korak_st, faza, zacetek, konec from izvedbe_koraki where izvedba_id in ${vIds}`, [ids]),
      this.db.q(`select izvedba_id, vrsta, zacetek, konec from pavze where izvedba_id in ${vIds}`, [ids]),
      this.db.q(
        `select izvedba_id, enota, sum(kolicina) as s from odpisi where razveljavljen is null and izvedba_id in ${vIds} group by izvedba_id, enota`,
        [ids],
      ),
    ]);
    return vrstice.map((v) => ({
      izvedba: vIzvedbo(v),
      uporabnikIme: v.uporabnik_ime as string,
      receptIme: v.recept_ime as string,
      koraki: koraki
        .filter((k) => k.izvedba_id === v.id)
        .map((k) => ({ korakSt: k.korak_st === null ? null : Number(k.korak_st), faza: k.faza as Faza, zacetek: ms(k.zacetek)!, konec: ms(k.konec) })),
      pavze: pavze
        .filter((k) => k.izvedba_id === v.id)
        .map((k) => ({ vrsta: k.vrsta as string, zacetek: ms(k.zacetek)!, konec: ms(k.konec) })),
      odpisG: Number(odpisi.find((x) => x.izvedba_id === v.id && x.enota === "g")?.s ?? 0),
      odpisKos: Number(odpisi.find((x) => x.izvedba_id === v.id && x.enota === "kos")?.s ?? 0),
    }));
  }

  async izvedbeZaZalogo() {
    return (
      await this.db.q("select id, recept_id, konec, izplen_kosi from izvedbe where status = 'koncano' and konec is not null order by konec desc")
    ).map((v) => ({
      id: v.id as string,
      konec: ms(v.konec)!,
      receptId: v.recept_id as string,
      izplenKosi: (v.izplen_kosi as Record<string, number> | null) ?? null,
    }));
  }

  async podpisPlana(od: string) {
    // Vsa tabela se zgosti v bazi (md5); do strežnika pride en niz. Imena tabel so konstante, ne vnos.
    const celi = [
      "uporabniki", "nastavitve", "delovne_vloge", "urniki", "odsotnosti", "zaprtja", "fiksne_naloge", "kupci",
      "narocila_kupcev", "izdaje", "zaloga_vnosi", "cilji_zaloge", "teden_zaloga", "plan_potrditve", "recepti", "izvedbe",
    ];
    const deli = [
      ...celi.map((t) => `(select md5(string_agg(t::text, ',' order by t::text)) from ${t} t)`),
      // naloge prikazanega tedna in zamujene (30 dni nazaj) + vsa štetja (podlaga zaloge)
      `(select md5(string_agg(t::text, ',' order by t::text)) from plan_naloge t where t.stetje is not null or t.datum between $1::date - 37 and $1::date + 13)`,
      // samo dodajanje: število zadošča
      "(select count(*)::text from recept_verzije)",
      "(select count(*)::text from izvedbe_dogodki)",
      "(select md5(string_agg(t::text, ',' order by t::text)) from pavze t join izvedbe i on i.id = t.izvedba_id where i.status not in ('koncano', 'preklicano'))",
    ];
    const [v] = await this.db.q(`select md5(concat_ws('|', ${deli.join(", ")})) as podpis`, [od]);
    return v.podpis as string;
  }

  async odstopanjaObdobja(od: string, do_: string): Promise<OdstopanjePrikaz[]> {
    return (
      await this.db.q(
        `select o.*, u.ime as uporabnik_ime, r.ime as recept_ime, i.zacetek as izvedba_zacetek from odstopanja o
         join uporabniki u on u.id = o.uporabnik_id
         join izvedbe i on i.id = o.izvedba_id
         join recepti r on r.id = i.recept_id
         where o.cas >= $1::timestamptz and o.cas < $2::timestamptz order by o.cas desc`,
        [od, do_],
      )
    ).map(vOdstopanje);
  }

  // --- Odpisi ---------------------------------------------------------------

  async dodajOdpis(v: Omit<Odpis, "id" | "datum">) {
    const [r] = await this.db.q(
      `insert into odpisi (uporabnik_id, izvedba_id, izdelek_ali_surovina, kolicina, enota, razlog, opomba, vrsta, surovina_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
      [v.uporabnikId, v.izvedbaId, v.izdelekAliSurovina, v.kolicina, v.enota, v.razlog, v.opomba, v.vrsta, v.surovinaId],
    );
    return vOdpis(r);
  }

  async shraniPushNarocnino(n: PushNarocnina) {
    await this.db.q(
      `insert into push_narocnine (endpoint, uporabnik_id, p256dh, auth) values ($1,$2,$3,$4)
       on conflict (endpoint) do update set uporabnik_id = excluded.uporabnik_id, p256dh = excluded.p256dh, auth = excluded.auth, aktivna = true`,
      [n.endpoint, n.uporabnikId, n.p256dh, n.auth],
    );
  }

  async izklopiPushNarocnino(endpoint: string) {
    await this.db.q("update push_narocnine set aktivna = false where endpoint = $1", [endpoint]);
  }

  async pushNarocnine() {
    return (await this.db.q("select * from push_narocnine where aktivna")).map((r) => ({
      endpoint: r.endpoint as string,
      uporabnikId: r.uporabnik_id as string,
      p256dh: r.p256dh as string,
      auth: r.auth as string,
    }));
  }

  async oznaciPushPoslano(kljuc: string) {
    const r = await this.db.q("insert into push_poslano (kljuc) values ($1) on conflict do nothing returning kljuc", [kljuc]);
    return r.length > 0;
  }

  async razveljaviOdpis(id: string, uporabnikId: string) {
    const [v] = await this.db.q(
      "update odpisi set razveljavljen = now(), razveljavil_id = $2 where id = $1 and razveljavljen is null returning izvedba_id",
      [id, uporabnikId],
    );
    return v ? { izvedbaId: (v.izvedba_id as string | null) ?? null } : null;
  }

  async odpisiObdobja(od: string, do_: string, uporabnikId: string | null): Promise<OdpisPrikaz[]> {
    return (
      await this.db.q(
        `select o.*, u.ime as uporabnik_ime, r.ime as recept_ime from odpisi o
         join uporabniki u on u.id = o.uporabnik_id
         left join izvedbe i on i.id = o.izvedba_id
         left join recepti r on r.id = i.recept_id
         where o.razveljavljen is null and o.datum >= $1::timestamptz and o.datum < $2::timestamptz
           and ($3::uuid is null or o.uporabnik_id = $3::uuid)
         order by o.datum desc`,
        [od, do_, uporabnikId],
      )
    ).map((v) => ({ ...vOdpis(v), uporabnikIme: v.uporabnik_ime as string, receptIme: (v.recept_ime as string | null) ?? null }));
  }

  async odpisiIzvedbe(izvedbaId: string) {
    return (await this.db.q("select * from odpisi where izvedba_id = $1 and razveljavljen is null order by datum", [izvedbaId])).map(vOdpis);
  }
}
