// Lokalna izvedba podatkovne plasti: SQLite datoteka na računalniku
// (vgrajen modul node:sqlite, brez dodatnih programov).

import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import bcrypt from "bcryptjs";
import { ocistiPravice } from "@/lib/pravice";
import { mejeIzVrstic } from "@/lib/kkt";
import { SQLITE_DOPOLNITVE, SQLITE_INDEKSI, SQLITE_SHEMA } from "./shema";
import {
  MAKS_NAPACNIH_PRIJAV,
  ZAKLEP_PRIJAVE_MS,
  type IzracunIzvedbe,
  type NovaIzvedba,
  type Podatki,
} from "../vmesnik";
import type { PushNarocnina,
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
  ShranjenDogodek,
  Recept,
  ReceptPovzetek,
  ReceptVerzija,
  ReceptVsebina,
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
  ProdajaVrstica,
  ProdajaPovezava,
  RvcPredlog,
  PreslikavaRvc,
  StanjeRvc,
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
    pravice: ocistiPravice(JSON.parse((v.pravice as string) ?? "[]")),
    delovneVloge: JSON.parse((v.delovne_vloge as string) || "[]"),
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
        `insert into surovine (id, ime, enota, kategorija, alergeni, opomba, prevodi, aktivna, ustvarjeno, vrsta, pakiranje)
         values (?,?,?,?,?,?,?,1,?,?,?)`,
      )
      .run(
        id, v.ime.trim(), v.enota ?? "g", v.kategorija ?? null, JSON.stringify(v.alergeni ?? []),
        v.opomba ?? null, JSON.stringify(v.prevodi ?? {}), new Date().toISOString(), v.vrsta ?? "surovina",
        v.pakiranje ?? null,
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

  async posodobiUporabnika(
    id: string,
    v: { ime?: string; vloga?: Vloga; aktiven?: boolean; pravice?: Pravica[]; delovneVloge?: string[] },
  ) {
    const o = await this.uporabnikPoId(id);
    if (!o) throw new Error("Uporabnik ne obstaja.");
    const ime = (v.ime ?? o.ime).trim();
    if (!ime) throw new Error("Ime je obvezno.");
    this.db
      .prepare("update uporabniki set ime = ?, vloga = ?, aktiven = ?, pravice = ?, delovne_vloge = ? where id = ?")
      .run(
        ime,
        v.vloga ?? o.vloga,
        (v.aktiven ?? o.aktiven) ? 1 : 0,
        JSON.stringify(ocistiPravice(v.pravice ?? o.pravice)),
        JSON.stringify(v.delovneVloge ?? o.delovneVloge),
        id,
      );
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

  // --- Oprema -------------------------------------------------------------

  async uvozPovezave() {
    return (this.db.prepare("select * from uvoz_recepti").all() as Vrstica[]).map((v) => ({
      izdelekId: v.izdelek_id as string,
      receptId: v.recept_id as string,
    }));
  }

  async shraniUvozPovezavo(izdelekId: string, receptId: string) {
    this.db
      .prepare("insert into uvoz_recepti (izdelek_id, recept_id) values (?,?) on conflict (izdelek_id) do update set recept_id = excluded.recept_id")
      .run(izdelekId, receptId);
  }

  async uvozeneMeritve(receptId: string): Promise<UvozenaMeritev[]> {
    return (this.db.prepare("select * from uvoz_meritve where recept_id = ? order by meritev_id, korak_kljuc").all(receptId) as Vrstica[]).map((v) => ({
      meritevId: v.meritev_id as string,
      korakKljuc: v.korak_kljuc as string,
      receptId: v.recept_id as string,
      verzija: v.verzija as number,
      datum: (v.datum as string | null) ?? null,
      minute: v.minute as number,
      faktor: v.faktor as number,
    }));
  }

  async shraniUvozeneMeritve(m: UvozenaMeritev[]) {
    const vstavi = this.db.prepare(
      "insert into uvoz_meritve (meritev_id, korak_kljuc, recept_id, verzija, datum, minute, faktor) values (?,?,?,?,?,?,?) on conflict (meritev_id, korak_kljuc) do update set datum = excluded.datum, minute = excluded.minute, faktor = excluded.faktor",
    );
    this.transakcija(() => {
      for (const x of m) vstavi.run(x.meritevId, x.korakKljuc, x.receptId, x.verzija, x.datum, x.minute, x.faktor);
    });
  }

  async seznamOpreme(): Promise<Oprema[]> {
    return (this.db.prepare("select * from oprema order by ustvarjeno, rowid").all() as Vrstica[]).map((v) => ({
      id: v.id as string,
      ime: v.ime as string,
      ureNaDan: v.ure_na_dan as number,
      nadomestekId: (v.nadomestek_id as string | null) ?? null,
      aktivna: v.aktivna === 1,
      vrsta: v.vrsta as Oprema["vrsta"],
      kapaciteta: (v.kapaciteta as number | null) ?? null,
      enota: (v.enota as string | null) ?? null,
    }));
  }

  async shraniOpremo(v: Omit<Oprema, "id">, id?: string): Promise<string> {
    const polja = [v.ime, v.ureNaDan, v.nadomestekId, v.aktivna ? 1 : 0, v.vrsta ?? "ozko_grlo", v.kapaciteta ?? null, v.enota ?? null];
    if (id) {
      this.db.prepare("update oprema set ime = ?, ure_na_dan = ?, nadomestek_id = ?, aktivna = ?, vrsta = ?, kapaciteta = ?, enota = ? where id = ?").run(...polja, id);
      return id;
    }
    const nov = randomUUID();
    this.db
      .prepare("insert into oprema (ime, ure_na_dan, nadomestek_id, aktivna, vrsta, kapaciteta, enota, id, ustvarjeno) values (?,?,?,?,?,?,?,?,?)")
      .run(...polja, nov, new Date().toISOString());
    return nov;
  }

  // --- Delovne vloge in urnik ---------------------------------------------

  async seznamVlog(): Promise<DelovnaVloga[]> {
    return (this.db.prepare("select * from delovne_vloge order by ustvarjeno, rowid").all() as Vrstica[]).map((v) => ({
      id: v.id as string,
      ime: v.ime as string,
      aktivna: v.aktivna === 1,
    }));
  }

  private preveriImeVloge(ime: string, razen: string | null): string {
    const t = ime.trim();
    if (!t) throw new Error("Ime vloge je obvezno.");
    const kljuc = t.toLocaleLowerCase("sl");
    const vse = this.db.prepare("select id, ime from delovne_vloge").all() as Vrstica[];
    if (vse.some((x) => x.id !== razen && (x.ime as string).toLocaleLowerCase("sl") === kljuc))
      throw new Error(`Vloga »${t}« že obstaja.`);
    return t;
  }

  async dodajVlogo(ime: string): Promise<DelovnaVloga> {
    const v = { id: randomUUID(), ime: this.preveriImeVloge(ime, null), aktivna: true };
    this.db.prepare("insert into delovne_vloge (id, ime, ustvarjeno) values (?,?,?)").run(v.id, v.ime, new Date().toISOString());
    return v;
  }

  async posodobiVlogo(id: string, v: { ime?: string; aktivna?: boolean }) {
    if (v.ime !== undefined)
      this.db.prepare("update delovne_vloge set ime = ? where id = ?").run(this.preveriImeVloge(v.ime, id), id);
    if (v.aktivna !== undefined) this.db.prepare("update delovne_vloge set aktivna = ? where id = ?").run(v.aktivna ? 1 : 0, id);
  }

  async seznamUrnikov(): Promise<Urnik[]> {
    return (this.db.prepare("select * from urniki where aktiven = 1 order by ustvarjeno, rowid").all() as Vrstica[]).map((v) => ({
      id: v.id as string,
      uporabnikId: (v.uporabnik_id as string | null) ?? null,
      vlogaId: (v.vloga_id as string | null) ?? null,
      dnevi: JSON.parse(v.dnevi as string),
      od: (v.od_ure as string | null) ?? null,
      do_: (v.do_ure as string | null) ?? null,
    }));
  }

  async dodajUrnik(v: Omit<Urnik, "id">) {
    const id = randomUUID();
    this.db
      .prepare("insert into urniki (id, uporabnik_id, vloga_id, dnevi, od_ure, do_ure, ustvarjeno) values (?,?,?,?,?,?,?)")
      .run(id, v.uporabnikId, v.vlogaId, JSON.stringify(v.dnevi), v.od, v.do_, new Date().toISOString());
    return id;
  }

  async arhivirajUrnik(id: string) {
    this.db.prepare("update urniki set aktiven = 0 where id = ?").run(id);
  }

  async seznamOdsotnosti(od: string): Promise<Odsotnost[]> {
    return (
      this.db.prepare("select * from odsotnosti where preklicano = 0 and do_dne >= ? order by od, rowid").all(od) as Vrstica[]
    ).map((v) => ({
      id: v.id as string,
      uporabnikId: v.uporabnik_id as string,
      od: v.od as string,
      do_: v.do_dne as string,
      vrsta: v.vrsta as VrstaOdsotnosti,
    }));
  }

  async dodajOdsotnost(v: Omit<Odsotnost, "id"> & { vneselId: string }) {
    const id = randomUUID();
    this.db
      .prepare("insert into odsotnosti (id, uporabnik_id, od, do_dne, vrsta, vnesel_id, vneseno) values (?,?,?,?,?,?,?)")
      .run(id, v.uporabnikId, v.od, v.do_, v.vrsta, v.vneselId, new Date().toISOString());
    return id;
  }

  async prekliciOdsotnost(id: string) {
    this.db.prepare("update odsotnosti set preklicano = 1 where id = ?").run(id);
  }

  async seznamZaprtij(od: string): Promise<Zaprtje[]> {
    return (this.db.prepare("select * from zaprtja where preklicano = 0 and do_dne >= ? order by od, rowid").all(od) as Vrstica[]).map((v) => ({
      id: v.id as string,
      od: v.od as string,
      do_: v.do_dne as string,
      vrsta: v.vrsta as VrstaZaprtja,
      opis: v.opis as string,
    }));
  }

  async dodajZaprtje(v: Omit<Zaprtje, "id"> & { vneselId: string }) {
    const id = randomUUID();
    this.db
      .prepare("insert into zaprtja (id, od, do_dne, vrsta, opis, vnesel_id, vneseno) values (?,?,?,?,?,?,?)")
      .run(id, v.od, v.do_, v.vrsta, v.opis, v.vneselId, new Date().toISOString());
    return id;
  }

  async prekliciZaprtje(id: string) {
    this.db.prepare("update zaprtja set preklicano = 1 where id = ?").run(id);
  }

  async zamenjajProdajo(vrstice: ProdajaVrstica[], uporabnikId: string) {
    const zdaj = new Date().toISOString();
    this.transakcija(() => {
      for (const m of new Set(vrstice.map((v) => v.mesec))) this.db.prepare("update prodaja_mesec set preklicano = 1 where mesec = ? and preklicano = 0").run(m);
      const vstavi = this.db.prepare(
        "insert into prodaja_mesec (id, mesec, artikel, kljuc, kanal, stranka, enota, kolicina, vrednost, vnesel_id, vneseno) values (?,?,?,?,?,?,?,?,?,?,?)",
      );
      for (const v of vrstice) vstavi.run(randomUUID(), v.mesec, v.artikel, v.kljuc, v.kanal, v.stranka, v.enota, v.kolicina, v.vrednost, uporabnikId, zdaj);
    });
  }

  async seznamProdaje(): Promise<ProdajaVrstica[]> {
    return (this.db.prepare("select * from prodaja_mesec where preklicano = 0 order by mesec, vrednost desc, rowid").all() as Vrstica[]).map((v) => ({
      mesec: v.mesec as string,
      artikel: v.artikel as string,
      kljuc: v.kljuc as string,
      kanal: v.kanal as ProdajaVrstica["kanal"],
      stranka: (v.stranka as string | null) ?? null,
      enota: v.enota as string,
      kolicina: v.kolicina as number,
      vrednost: v.vrednost as number,
    }));
  }

  async seznamPovezavProdaje(): Promise<ProdajaPovezava[]> {
    return (this.db.prepare("select * from prodaja_povezava order by ime").all() as Vrstica[]).map((v) => ({
      kljuc: v.kljuc as string,
      ime: v.ime as string,
      receptId: (v.recept_id as string | null) ?? null,
      izloci: v.izloci === 1,
    }));
  }

  async nastaviPovezavoProdaje(p: ProdajaPovezava, uporabnikId: string) {
    this.db
      .prepare(
        `insert into prodaja_povezava (kljuc, ime, recept_id, izloci, vnesel_id, vneseno) values (?,?,?,?,?,?)
         on conflict(kljuc) do update set ime = excluded.ime, recept_id = excluded.recept_id, izloci = excluded.izloci, vnesel_id = excluded.vnesel_id, vneseno = excluded.vneseno`,
      )
      .run(p.kljuc, p.ime, p.receptId, p.izloci ? 1 : 0, uporabnikId, new Date().toISOString());
  }

  async uvoziRvc(v: Omit<RvcPredlog, "stanje">[], uporabnikId: string) {
    const r = { novi: 0, spremenjeni: 0, enaki: 0 };
    const zdaj = new Date().toISOString();
    this.transakcija(() => {
      const prebrano = this.db.prepare("select vrednost, enota from rvc_predlog where kljuc = ?");
      const vstavi = this.db.prepare(
        `insert into rvc_predlog (kljuc, vrsta, vir, ime, sestavina, vrednost, enota, dobavitelj, uvozeno) values (?,?,?,?,?,?,?,?,?)
         on conflict(kljuc) do update set vir = excluded.vir, ime = excluded.ime, sestavina = excluded.sestavina, vrednost = excluded.vrednost, enota = excluded.enota,
           dobavitelj = excluded.dobavitelj, uvozeno = excluded.uvozeno, stanje = 'caka', odlocil_id = null, odlocitev = null`,
      );
      for (const p of v) {
        const prej = prebrano.get(p.kljuc) as Vrstica | undefined;
        if (prej && Math.abs((prej.vrednost as number) - p.vrednost) < 1e-9 && prej.enota === p.enota) {
          r.enaki++;
          continue;
        }
        if (prej) r.spremenjeni++;
        else r.novi++;
        vstavi.run(p.kljuc, p.vrsta, p.vir, p.ime, p.sestavina, p.vrednost, p.enota, p.dobavitelj, zdaj);
      }
    });
    void uporabnikId;
    return r;
  }

  async seznamRvc(): Promise<RvcPredlog[]> {
    return (this.db.prepare("select * from rvc_predlog order by ime, rowid").all() as Vrstica[]).map((v) => ({
      kljuc: v.kljuc as string,
      vrsta: v.vrsta as RvcPredlog["vrsta"],
      vir: v.vir as string,
      ime: v.ime as string,
      sestavina: (v.sestavina as string | null) ?? null,
      vrednost: v.vrednost as number,
      enota: v.enota as string,
      dobavitelj: (v.dobavitelj as string | null) ?? null,
      stanje: v.stanje as StanjeRvc,
    }));
  }

  async seznamPreslikavRvc(): Promise<PreslikavaRvc[]> {
    return (this.db.prepare("select kljuc, ime, surovina_id, recept_id from rvc_preslikava order by ime").all() as Vrstica[]).map((v) => ({
      kljuc: v.kljuc as string,
      ime: v.ime as string,
      surovinaId: (v.surovina_id as string | null) ?? null,
      receptId: (v.recept_id as string | null) ?? null,
    }));
  }

  async nastaviPreslikavoRvc(kljuc: string, ime: string, cilj: { surovinaId: string } | { receptId: string } | null, uporabnikId: string) {
    if (!cilj) return void this.db.prepare("delete from rvc_preslikava where kljuc = ?").run(kljuc);
    this.db
      .prepare(
        `insert into rvc_preslikava (kljuc, ime, surovina_id, recept_id, vnesel_id, vneseno) values (?, ?, ?, ?, ?, ?)
         on conflict (kljuc) do update set ime = excluded.ime, surovina_id = excluded.surovina_id, recept_id = excluded.recept_id,
           vnesel_id = excluded.vnesel_id, vneseno = excluded.vneseno`,
      )
      .run(kljuc, ime, "surovinaId" in cilj ? cilj.surovinaId : null, "receptId" in cilj ? cilj.receptId : null, uporabnikId, new Date().toISOString());
  }

  async seznamPrezrtihRvc() {
    return (this.db.prepare("select kljuc, ime from rvc_prezri order by ime").all() as Vrstica[]).map((v) => ({ kljuc: v.kljuc as string, ime: v.ime as string }));
  }

  async nastaviPrezriRvc(kljuc: string, ime: string, prezri: boolean, uporabnikId: string) {
    if (!prezri) return void this.db.prepare("delete from rvc_prezri where kljuc = ?").run(kljuc);
    this.db.prepare("insert into rvc_prezri (kljuc, ime, vnesel_id, vneseno) values (?, ?, ?, ?) on conflict (kljuc) do nothing").run(kljuc, ime, uporabnikId, new Date().toISOString());
  }

  async odlociRvc(kljuci: string[], stanje: Exclude<StanjeRvc, "caka">, uporabnikId: string) {
    const zdaj = new Date().toISOString();
    this.transakcija(() => {
      const u = this.db.prepare("update rvc_predlog set stanje = ?, odlocil_id = ?, odlocitev = ? where kljuc = ?");
      for (const k of kljuci) u.run(stanje, uporabnikId, zdaj, k);
    });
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
    const kkt = this.db.prepare("select * from koraki_kkt where korak_id = ? order by vrstni_red");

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
      lastnikVlogaId: (r.lastnik_vloga_id as string | null) ?? null,
      skladisce: (r.skladisce as ReceptVsebina["skladisce"]) ?? null,
      vrstaNaloge: (r.vrsta_naloge as ReceptVsebina["vrstaNaloge"]) ?? null,
      sarzaMinKg: (r.sarza_min_kg as number | null) ?? null,
      sarzaMaxKg: (r.sarza_max_kg as number | null) ?? null,
      najzgodnejeDan: (r.najzgodneje_dan as number | null) ?? null,
      sestavine: vse("sestavine").map((s) => ({
        ...(s.skupina ? { skupina: s.skupina as string } : {}),
        ...(s.korak_kljuc ? { korakKljuc: s.korak_kljuc as string } : {}),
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
        material: JSON.parse((e.material as string) || "[]"),
      })),
      koraki: vse("koraki").map((k) => {
        const preverjanja = kkt.all(k.id as string) as Vrstica[];
        return {
          id: k.id as string,
          faza: k.faza as Faza,
          besedilo: k.besedilo as string,
          pogoj: (k.pogoj as string | null) ?? null,
          timerMin: (k.timer_min as number | null) ?? null,
          videoUrl: (k.video_url as string | null) ?? null,
          stdCasMin: (k.std_cas_min as number | null) ?? null,
          opremaId: (k.oprema_id as string | null) ?? null,
          opremaMin: (k.oprema_min as number | null) ?? null,
          kljuc: (k.kljuc as string | null) ?? (k.id as string),
          tip: k.tip as TipKoraka,
          minOseb: k.min_oseb as number,
          skaliranje: k.skaliranje as Skaliranje,
          opremaKolicina: (k.oprema_kolicina as number | null) ?? null,
          predTem: JSON.parse(k.pred_tem as string) as string[],
          vzporedno: JSON.parse(k.vzporedno as string) as string[],
          cakanjeDlje: k.cakanje_dlje === 1,
          kkt: preverjanja.map((x) => x.besedilo as string),
          ...mejeIzVrstic(preverjanja),
        };
      }),
    };
  }

  async shraniRecept(vsebina: ReceptVsebina, spremenilId: string | null, id?: string) {
    const rid = this.shraniReceptSync(vsebina, spremenilId, id);
    return (await this.receptPoId(rid))!;
  }

  private shraniReceptSync(v: ReceptVsebina, spremenilId: string | null, id?: string): string {
    if (!v.ime.trim()) throw new Error("Ime recepta je obvezno.");
    if (!(v.osnovnaSarzaG > 0)) throw new Error("Osnovni batch mora biti večji od 0.");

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
      this.db
        .prepare(
          `update recepti set lastnik_vloga_id = ?, skladisce = ?, vrsta_naloge = ?, sarza_min_kg = ?,
           sarza_max_kg = ?, najzgodneje_dan = ? where id = ?`,
        )
        .run(
          v.lastnikVlogaId ?? null, v.skladisce ?? null, v.vrstaNaloge ?? null, v.sarzaMinKg ?? null,
          v.sarzaMaxKg ?? null, v.najzgodnejeDan ?? null, r,
        );
      v.sestavine.forEach((s, i) =>
        this.db
          .prepare(
            "insert into sestavine (id, recept_id, kljuc, surovina_id, ime, kolicina_g, vrstni_red, skupina, korak_kljuc) values (?,?,?,?,?,?,?,?,?)",
          )
          .run(randomUUID(), r, s.kljuc, s.surovinaId ?? null, s.ime, s.kolicinaG, i, s.skupina ?? null, s.korakKljuc ?? null),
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
            "insert into embalaza (id, recept_id, kljuc, ime, vsebina_g, kupec, prioriteta, nalepka, material) values (?,?,?,?,?,?,?,?,?)",
          )
          .run(randomUUID(), r, e.kljuc, e.ime, e.vsebinaG, e.kupec, e.prioriteta, e.nalepka ? 1 : 0, JSON.stringify(e.material ?? [])),
      );
      v.koraki.forEach((k, i) => {
        const kid = randomUUID();
        this.db
          .prepare(
            "insert into koraki (id, recept_id, vrstni_red, faza, besedilo, pogoj, timer_min, video_url, std_cas_min, oprema_id, oprema_min, kljuc, tip, min_oseb, skaliranje, oprema_kolicina, pred_tem, vzporedno, cakanje_dlje) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          )
          .run(kid, r, i, k.faza, k.besedilo, k.pogoj, k.timerMin, k.videoUrl, k.stdCasMin, k.opremaId ?? null, k.opremaMin ?? null,
            k.kljuc ?? kid, k.tip ?? "aktivno", k.minOseb ?? 1, k.skaliranje ?? "fiksno", k.opremaKolicina ?? null,
            JSON.stringify(k.predTem ?? []), JSON.stringify(k.vzporedno ?? []), k.cakanjeDlje ? 1 : 0);
        k.kkt.forEach((b, j) =>
          this.db
            .prepare("insert into koraki_kkt (id, korak_id, besedilo, vrstni_red, enota, meja_min, meja_max) values (?,?,?,?,?,?,?)")
            .run(randomUUID(), kid, b, j, k.kktMeje?.[j]?.enota ?? null, k.kktMeje?.[j]?.min ?? null, k.kktMeje?.[j]?.max ?? null),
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
        "update surovine set ime=?, enota=?, kategorija=?, alergeni=?, opomba=?, prevodi=?, aktivna=?, vrsta=?, pakiranje=? where id=?",
      )
      .run(
        zdaj.ime.trim(), zdaj.enota, zdaj.kategorija, JSON.stringify(zdaj.alergeni), zdaj.opomba,
        JSON.stringify(zdaj.prevodi), zdaj.aktivna ? 1 : 0, zdaj.vrsta, zdaj.pakiranje, id,
      );
    return vSurovino(this.db.prepare("select * from surovine where id = ?").get(id) as Vrstica);
  }

  // --- Tedenski seznam surovin ---------------------------------------------

  async zalogaVnosi(): Promise<ZalogaVnos[]> {
    return (this.db.prepare("select * from zaloga_vnosi order by cas, rowid").all() as Vrstica[]).map((v) => ({
      cas: Date.parse(v.cas as string),
      vrsta: v.vrsta as ZalogaVnos["vrsta"],
      surovine: JSON.parse(v.surovine as string),
      izdelki: JSON.parse(v.izdelki as string),
      potrditevId: (v.potrditev_id as string | null) ?? null,
    }));
  }

  async shraniZalogaVnos(v: ZalogaVnos, uporabnikId: string) {
    const r = this.db
      .prepare(
        `insert into zaloga_vnosi (id, vrsta, cas, surovine, izdelki, potrditev_id, vnesel_id) values (?,?,?,?,?,?,?)
         on conflict (potrditev_id) do nothing`,
      )
      .run(
        randomUUID(), v.vrsta, new Date(v.cas).toISOString(), JSON.stringify(v.surovine), JSON.stringify(v.izdelki),
        v.potrditevId, uporabnikId,
      );
    return r.changes > 0;
  }

  async cilji(): Promise<CiljZaloge[]> {
    return (
      this.db
        .prepare(
          `select * from cilji_zaloge c where rowid = (select max(rowid) from cilji_zaloge
           where recept_id = c.recept_id and embalaza_kljuc = c.embalaza_kljuc) order by rowid`,
        )
        .all() as Vrstica[]
    ).map((v) => ({
      receptId: v.recept_id as string,
      embalazaKljuc: v.embalaza_kljuc as string,
      cilj: v.cilj as number,
      minimum: v.minimum as number,
      poraba: (v.poraba as number | null) ?? null,
      zavrnjenoPovprecje: (v.zavrnjeno_povprecje as number | null) ?? null,
    }));
  }

  async shraniCilj(c: CiljZaloge, uporabnikId: string) {
    this.db
      .prepare(
        `insert into cilji_zaloge (id, recept_id, embalaza_kljuc, cilj, minimum, poraba, zavrnjeno_povprecje, cas, vnesel_id)
         values (?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        randomUUID(), c.receptId, c.embalazaKljuc, c.cilj, c.minimum, c.poraba, c.zavrnjenoPovprecje,
        new Date().toISOString(), uporabnikId,
      );
  }

  private static vPotrditev(v: Vrstica): PotrditevTedna {
    return {
      id: v.id as string,
      teden: v.teden as string,
      podpis: v.podpis as string,
      posnetek: JSON.parse(v.posnetek as string),
      potrdil: (v.potrdil_ime as string | null) ?? null,
      potrjeno: v.potrjeno as string,
    };
  }

  async potrdiTeden(v: { teden: string; podpis: string; posnetek: unknown; potrdilId: string }) {
    const id = randomUUID();
    this.db
      .prepare("insert into plan_potrditve (id, teden, podpis, posnetek, potrdil_id, potrjeno) values (?,?,?,?,?,?)")
      .run(id, v.teden, v.podpis, JSON.stringify(v.posnetek), v.potrdilId, new Date().toISOString());
    return LokalniPodatki.vPotrditev(
      this.db.prepare("select p.*, u.ime as potrdil_ime from plan_potrditve p left join uporabniki u on u.id = p.potrdil_id where p.id = ?").get(id) as Vrstica,
    );
  }

  async potrditveTedna(teden: string) {
    return (
      this.db
        .prepare(
          "select p.*, u.ime as potrdil_ime from plan_potrditve p left join uporabniki u on u.id = p.potrdil_id where p.teden = ? order by p.potrjeno desc, p.rowid desc",
        )
        .all(teden) as Vrstica[]
    ).map(LokalniPodatki.vPotrditev);
  }

  async osnutek(teden: string): Promise<Osnutek | null> {
    const v = this.db.prepare("select * from plan_osnutki where teden = ? order by rowid desc limit 1").get(teden) as Vrstica | undefined;
    return v
      ? { id: v.id as string, teden: v.teden as string, naloge: JSON.parse(v.vsebina as string), potrjeno: (v.potrjeno as string | null) ?? null }
      : null;
  }

  async dodajOsnutek(teden: string, naloge: OsnutekNaloga[], uporabnikId: string) {
    this.db
      .prepare("insert into plan_osnutki (id, teden, vsebina, ustvaril_id, ustvarjeno) values (?,?,?,?,?)")
      .run(randomUUID(), teden, JSON.stringify(naloge), uporabnikId, new Date().toISOString());
  }

  async posodobiOsnutek(id: string, naloge: OsnutekNaloga[]) {
    return this.db.prepare("update plan_osnutki set vsebina = ? where id = ? and potrjeno is null").run(JSON.stringify(naloge), id).changes === 1;
  }

  async potrdiOsnutek(id: string, uporabnikId: string) {
    return this.db.prepare("update plan_osnutki set potrjeno = ?, potrdil_id = ? where id = ? and potrjeno is null").run(new Date().toISOString(), uporabnikId, id).changes === 1;
  }

  // --- Naročila strank in izdaje -------------------------------------------

  private static readonly NAROCILA_SQL = `select n.*, u.ime as ustvaril_ime,
    coalesce((select sum(i.kolicina) from izdaje i where i.narocilo_id = n.id and i.storno_od is null), 0)
    + coalesce((select sum(s.kolicina) from izdaje s join izdaje o on o.id = s.storno_od where o.narocilo_id = n.id), 0) as izdano
    from narocila_kupcev n left join uporabniki u on u.id = n.ustvaril_id`;

  private static vNarocilo(v: Vrstica): NarociloKupca {
    return {
      id: v.id as string,
      kupecId: v.kupec_id as string,
      receptId: v.recept_id as string,
      embalazaKljuc: v.embalaza_kljuc as string,
      kolicina: v.kolicina as number,
      rok: (v.rok as string | null) ?? null,
      opomba: (v.opomba as string | null) ?? null,
      status: v.status as StatusNarocila,
      ustvaril: (v.ustvaril_ime as string | null) ?? null,
      ustvarjeno: v.ustvarjeno as string,
      izdano: Number(v.izdano),
    };
  }

  async seznamNarocil() {
    return (this.db.prepare(`${LokalniPodatki.NAROCILA_SQL} order by n.ustvarjeno desc`).all() as Vrstica[]).map(LokalniPodatki.vNarocilo);
  }

  async dodajNarocilo(v: {
    kupecId: string; receptId: string; embalazaKljuc: string; kolicina: number;
    rok: string | null; opomba: string | null; ustvarilId: string;
  }) {
    const id = randomUUID();
    this.db
      .prepare(
        "insert into narocila_kupcev (id, kupec_id, recept_id, embalaza_kljuc, kolicina, rok, opomba, ustvaril_id, ustvarjeno) values (?,?,?,?,?,?,?,?,?)",
      )
      .run(id, v.kupecId, v.receptId, v.embalazaKljuc, v.kolicina, v.rok, v.opomba, v.ustvarilId, new Date().toISOString());
    return LokalniPodatki.vNarocilo(this.db.prepare(`${LokalniPodatki.NAROCILA_SQL} where n.id = ?`).get(id) as Vrstica);
  }

  async nastaviStatusNarocila(id: string, status: StatusNarocila) {
    const r = this.db.prepare("update narocila_kupcev set status = ? where id = ?").run(status, id);
    if (!r.changes) throw new Error("Naročilo ne obstaja.");
    return LokalniPodatki.vNarocilo(this.db.prepare(`${LokalniPodatki.NAROCILA_SQL} where n.id = ?`).get(id) as Vrstica);
  }

  private static readonly IZDAJE_SQL = `select i.*, u.ime as vnesel_ime from izdaje i left join uporabniki u on u.id = i.vnesel_id`;

  private static vIzdajo(v: Vrstica): Izdaja {
    return {
      id: v.id as string,
      kupecId: v.kupec_id as string,
      receptId: v.recept_id as string,
      embalazaKljuc: v.embalaza_kljuc as string,
      kolicina: v.kolicina as number,
      datum: v.datum as string,
      narociloId: (v.narocilo_id as string | null) ?? null,
      stornoOd: (v.storno_od as string | null) ?? null,
      opomba: (v.opomba as string | null) ?? null,
      vnesel: (v.vnesel_ime as string | null) ?? null,
      vneseno: v.vneseno as string,
    };
  }

  async seznamIzdaj() {
    return (this.db.prepare(`${LokalniPodatki.IZDAJE_SQL} order by i.datum desc, i.rowid desc`).all() as Vrstica[]).map(LokalniPodatki.vIzdajo);
  }

  private vstaviIzdajo(v: {
    kupecId: string; receptId: string; embalazaKljuc: string; kolicina: number; datum: string;
    narociloId: string | null; stornoOd: string | null; opomba: string | null; vneselId: string;
  }) {
    const id = randomUUID();
    this.db
      .prepare(
        "insert into izdaje (id, kupec_id, recept_id, embalaza_kljuc, kolicina, datum, narocilo_id, storno_od, opomba, vnesel_id, vneseno) values (?,?,?,?,?,?,?,?,?,?,?)",
      )
      .run(id, v.kupecId, v.receptId, v.embalazaKljuc, v.kolicina, v.datum, v.narociloId, v.stornoOd, v.opomba, v.vneselId, new Date().toISOString());
    return LokalniPodatki.vIzdajo(this.db.prepare(`${LokalniPodatki.IZDAJE_SQL} where i.id = ?`).get(id) as Vrstica);
  }

  async dodajIzdajo(v: {
    kupecId: string; receptId: string; embalazaKljuc: string; kolicina: number; datum: string;
    narociloId: string | null; opomba: string | null; vneselId: string;
  }) {
    return this.vstaviIzdajo({ ...v, stornoOd: null });
  }

  async stornirajIzdajo(id: string, vneselId: string) {
    const o = this.db.prepare("select * from izdaje where id = ?").get(id) as Vrstica | undefined;
    if (!o) throw new Error("Izdaja ne obstaja.");
    if (o.storno_od) throw new Error("Storno vnosa ni mogoče stornirati.");
    if (this.db.prepare("select 1 from izdaje where storno_od = ?").get(id)) throw new Error("Izdaja je že stornirana.");
    return this.vstaviIzdajo({
      kupecId: o.kupec_id as string,
      receptId: o.recept_id as string,
      embalazaKljuc: o.embalaza_kljuc as string,
      kolicina: -(o.kolicina as number),
      datum: o.datum as string,
      narociloId: (o.narocilo_id as string | null) ?? null,
      stornoOd: id,
      opomba: null,
      vneselId,
    });
  }

  // --- Kupci in ceniki -----------------------------------------------------

  private kupecIzVrstice(v: Vrstica): Kupec {
    return { id: v.id as string, ime: v.ime as string, opomba: (v.opomba as string | null) ?? null, aktiven: v.aktiven === 1 };
  }

  async seznamKupcev() {
    return (this.db.prepare("select * from kupci").all() as Vrstica[])
      .map((v) => this.kupecIzVrstice(v))
      .sort((a, b) => a.ime.localeCompare(b.ime, "sl"));
  }

  private kupecPoImenu(ime: string) {
    const kljuc = ime.trim().toLocaleLowerCase("sl");
    return this.db
      .prepare("select * from kupci")
      .all()
      .map((v) => this.kupecIzVrstice(v as Vrstica))
      .find((k) => k.ime.toLocaleLowerCase("sl") === kljuc);
  }

  async dodajKupca(v: { ime: string; opomba: string | null }) {
    const ime = v.ime.trim();
    if (!ime) throw new Error("Ime kupca je obvezno.");
    if (this.kupecPoImenu(ime)) throw new Error(`Kupec »${ime}« že obstaja.`);
    const id = randomUUID();
    this.db
      .prepare("insert into kupci (id, ime, opomba, aktiven, ustvarjeno) values (?,?,?,1,?)")
      .run(id, ime, v.opomba, new Date().toISOString());
    return this.kupecIzVrstice(this.db.prepare("select * from kupci where id = ?").get(id) as Vrstica);
  }

  async posodobiKupca(id: string, v: { ime?: string; opomba?: string | null; aktiven?: boolean }) {
    const o = this.db.prepare("select * from kupci where id = ?").get(id) as Vrstica | undefined;
    if (!o) throw new Error("Kupec ne obstaja.");
    const zdaj = { ...this.kupecIzVrstice(o), ...v };
    if (!zdaj.ime.trim()) throw new Error("Ime kupca je obvezno.");
    const drug = this.kupecPoImenu(zdaj.ime);
    if (drug && drug.id !== id) throw new Error(`Kupec »${zdaj.ime.trim()}« že obstaja.`);
    this.db
      .prepare("update kupci set ime=?, opomba=?, aktiven=? where id=?")
      .run(zdaj.ime.trim(), zdaj.opomba, zdaj.aktiven ? 1 : 0, id);
    return this.kupecIzVrstice(this.db.prepare("select * from kupci where id = ?").get(id) as Vrstica);
  }

  private static readonly CENIK_SQL = `select c.*, u.ime as vnesel_ime from ceniki c left join uporabniki u on u.id = c.vnesel_id`;

  private static vCenik(v: Vrstica): CenikVnos {
    return {
      id: v.id as string,
      kupecId: (v.kupec_id as string | null) ?? null,
      receptId: v.recept_id as string,
      embalazaKljuc: v.embalaza_kljuc as string,
      cenaEur: v.cena_eur as number,
      veljaOd: v.velja_od as string,
      kajCe: v.kaj_ce === 1,
      vnesel: (v.vnesel_ime as string | null) ?? null,
      vneseno: v.vneseno as string,
    };
  }

  async cenikVnosi() {
    return (
      this.db.prepare(`${LokalniPodatki.CENIK_SQL} order by c.velja_od desc, c.vneseno desc`).all() as Vrstica[]
    ).map(LokalniPodatki.vCenik);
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
    const id = randomUUID();
    this.db
      .prepare(
        "insert into ceniki (id, kupec_id, recept_id, embalaza_kljuc, cena_eur, velja_od, kaj_ce, vnesel_id, vneseno) values (?,?,?,?,?,?,?,?,?)",
      )
      .run(id, v.kupecId, v.receptId, v.embalazaKljuc, v.cenaEur, v.veljaOd, v.kajCe ? 1 : 0, v.vneselId, new Date().toISOString());
    return LokalniPodatki.vCenik(this.db.prepare(`${LokalniPodatki.CENIK_SQL} where c.id = ?`).get(id) as Vrstica);
  }

  async shraniPosnetekStroska(izvedbaId: string, strosek: unknown, izracunalId: string | null) {
    this.db
      .prepare("insert into izvedbe_stroski (id, izvedba_id, izracunano, strosek, izracunal_id) values (?,?,?,?,?)")
      .run(randomUUID(), izvedbaId, new Date().toISOString(), JSON.stringify(strosek), izracunalId);
  }

  async posnetkiStroskov(izvedbaIds: string[]) {
    const rezultat: Record<string, PosnetekStroska> = {};
    if (!izvedbaIds.length) return rezultat;
    const vrstice = this.db
      .prepare(
        `select * from izvedbe_stroski where izvedba_id in (${izvedbaIds.map(() => "?").join(",")}) order by izracunano asc, rowid asc`,
      )
      .all(...izvedbaIds) as Vrstica[];
    for (const v of vrstice) {
      // naknadni vnosi povozijo prejšnje (stari ostanejo v bazi)
      rezultat[v.izvedba_id as string] = {
        izvedbaId: v.izvedba_id as string,
        izracunano: v.izracunano as string,
        strosek: JSON.parse(v.strosek as string),
      };
    }
    return rezultat;
  }

  async nastavitve(): Promise<Nastavitve> {
    const v = new Map((this.db.prepare("select kljuc, vrednost from nastavitve").all() as Vrstica[]).map((x) => [x.kljuc, x.vrednost]));
    return {
      urnaPostavkaEur: Number(v.get("urna_postavka_eur") ?? 0),
      rezijaPct: Number(v.get("rezija_pct") ?? 0),
      opozoriloRokDni: Number(v.get("opozorilo_rok_dni") ?? 2),
      maxUrNaDan: Number(v.get("max_ur_na_dan") ?? 6),
      delovniDnevi: JSON.parse((v.get("delovni_dnevi") as string) ?? "[1,2,3,4,5]"),
      cikel: v.get("cikel") ? JSON.parse(v.get("cikel") as string) : null,
    };
  }

  async shraniNastavitve(n: Nastavitve, uporabnikId: string) {
    const zdaj = new Date().toISOString();
    const q = this.db.prepare(
      "insert into nastavitve (kljuc, vrednost, spremenil_id, spremenjeno) values (?,?,?,?) on conflict(kljuc) do update set vrednost=excluded.vrednost, spremenil_id=excluded.spremenil_id, spremenjeno=excluded.spremenjeno",
    );
    q.run("urna_postavka_eur", String(n.urnaPostavkaEur), uporabnikId, zdaj);
    q.run("rezija_pct", String(n.rezijaPct), uporabnikId, zdaj);
    if (n.opozoriloRokDni !== undefined) q.run("opozorilo_rok_dni", String(n.opozoriloRokDni), uporabnikId, zdaj);
    if (n.maxUrNaDan !== undefined) q.run("max_ur_na_dan", String(n.maxUrNaDan), uporabnikId, zdaj);
    if (n.delovniDnevi !== undefined) q.run("delovni_dnevi", JSON.stringify(n.delovniDnevi), uporabnikId, zdaj);
    if (n.cikel !== undefined) q.run("cikel", JSON.stringify(n.cikel), uporabnikId, zdaj);
    return this.nastavitve();
  }

  private static readonly CENE_SQL = `select c.*, u.ime as vnesel_ime from surovine_cene c
    left join uporabniki u on u.id = c.vnesel_id`;

  async ceneSurovin() {
    return (
      this.db.prepare(`${LokalniPodatki.CENE_SQL} order by c.velja_od desc, c.vneseno desc`).all() as Vrstica[]
    ).map(vCeno);
  }

  async dodajCenoSurovine(v: {
    surovinaId: string;
    cenaNaEnoto: number;
    veljaOd: string;
    dobavitelj: string | null;
    vneselId: string;
  }) {
    const s = this.db.prepare("select enota from surovine where id = ?").get(v.surovinaId) as Vrstica | undefined;
    if (!s) throw new Error("Surovina ne obstaja.");
    const kolicina = s.enota === "g" ? 1000 : 1;
    const id = randomUUID();
    this.db
      .prepare(
        "insert into surovine_cene (id, surovina_id, cena_eur, kolicina, dobavitelj, velja_od, vnesel_id, vneseno) values (?,?,?,?,?,?,?,?)",
      )
      .run(id, v.surovinaId, Math.round(v.cenaNaEnoto * kolicina * 10000) / 10000, kolicina, v.dobavitelj, v.veljaOd, v.vneselId, new Date().toISOString());
    return vCeno(this.db.prepare(`${LokalniPodatki.CENE_SQL} where c.id = ?`).get(id) as Vrstica);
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
      const o = this.db.prepare(
        `insert into odstopanja (id, izvedba_id, uporabnik_id, korak_st, kkt, vrednost, enota, meja_min, meja_max, narobe, ukrep, cas)
         values (?,?,?,?,?,?,?,?,?,?,?,?) on conflict (id) do nothing`,
      );
      for (const r of v.odstopanja)
        o.run(
          r.id, izvedbaId, v.uporabnikId, r.korakSt, r.kkt, r.vrednost, r.meja?.enota ?? null,
          r.meja?.min ?? null, r.meja?.max ?? null, r.narobe, r.ukrep, iso(r.cas),
        );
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

  private static PLAN_SELECT = `select pn.*, r.ime as recept_ime, u1.ime as prevzel_ime, u2.ime as koncal_ime,
    dv.ime as vloga_ime, u3.ime as privzeti_ime
    from plan_naloge pn
    left join recepti r on r.id = pn.recept_id
    left join uporabniki u1 on u1.id = pn.prevzel_id
    left join uporabniki u2 on u2.id = pn.koncal_id
    left join delovne_vloge dv on dv.id = pn.vloga_id
    left join uporabniki u3 on u3.id = pn.privzeti_lastnik_id`;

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
        `insert into plan_naloge (id, datum, vrstni_red, recept_id, besedilo, razdelitev, opomba, status, vloga_id, vrsta, narocilo_kupca_id)
         values (?,?,?,?,?,?,?,'odprto', (select lastnik_vloga_id from recepti where id = ?), ?, ?)`,
      )
      .run(
        id, v.datum, n, v.receptId, v.besedilo, v.narocilo ? JSON.stringify(v.narocilo) : null, v.opomba, v.receptId,
        v.vrsta ?? null, v.narociloKupcaId ?? null,
      );
    return id;
  }

  async arhivirajPlanNalogo(id: string, uporabnikId: string) {
    this.db
      .prepare("update plan_naloge set arhivirano = ?, arhiviral_id = ? where id = ? and arhivirano is null")
      .run(new Date().toISOString(), uporabnikId, id);
  }

  async razveljaviIzvedbeNaloge(nalogaId: string, uporabnikId: string) {
    this.transakcija(() => {
      const zdaj = new Date().toISOString();
      const izvedbe = this.db
        .prepare("select id from izvedbe where plan_naloga_id = ? and status <> 'preklicano'")
        .all(nalogaId) as Vrstica[];
      for (const v of izvedbe) {
        const id = v.id as string;
        this.db.prepare("update izvedbe set status = 'preklicano', konec = coalesce(konec, ?) where id = ?").run(zdaj, id);
        this.db.prepare("update izvedbe_koraki set konec = ? where izvedba_id = ? and konec is null").run(zdaj, id);
        this.db.prepare("update pavze set konec = ? where izvedba_id = ? and konec is null").run(zdaj, id);
        this.db
          .prepare(
            `insert into izvedbe_dogodki (id, izvedba_id, zap_st, vrsta, podatki, cas, prejeto)
             select ?, ?, coalesce(max(zap_st), 0) + 1, 'razveljavi', ?, ?, ? from izvedbe_dogodki where izvedba_id = ?`,
          )
          .run(randomUUID(), id, JSON.stringify({ kdo: uporabnikId }), zdaj, zdaj, id);
      }
    });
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
    if (s.privzetiLastnikId !== undefined)
      this.db.prepare("update plan_naloge set privzeti_lastnik_id=? where id=?").run(s.privzetiLastnikId, id);
    if (s.narocilo !== undefined)
      this.db
        .prepare("update plan_naloge set razdelitev=? where id=?")
        .run(s.narocilo ? JSON.stringify(s.narocilo) : null, id);
  }

  async razporediDan(datum: string, ids: string[]) {
    const u = this.db.prepare("update plan_naloge set datum = ?, vrstni_red = ? where id = ?");
    this.transakcija(() => ids.forEach((id, i) => u.run(datum, i, id)));
  }

  async stetja(): Promise<Stetje[]> {
    return (this.db.prepare("select stetje from plan_naloge where stetje is not null").all() as Vrstica[]).map((v) =>
      JSON.parse(v.stetje as string),
    );
  }

  async shraniStetje(nalogaId: string, stetje: Stetje) {
    const r = this.db
      .prepare("update plan_naloge set stetje = ? where id = ? and stetje is null")
      .run(JSON.stringify(stetje), nalogaId);
    return Number(r.changes) === 1;
  }

  async nalogaNarocila(narociloId: string) {
    const v = this.db
      .prepare(`${LokalniPodatki.PLAN_SELECT} where pn.narocilo_kupca_id = ? and pn.arhivirano is null`)
      .get(narociloId) as Vrstica | undefined;
    return v ? vNalogo(v) : null;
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
        `insert into fiksne_naloge (id, dan_v_tednu, recept_id, besedilo, razdelitev, opomba, aktivna, ustvarjeno, vrsta, teden_cikla)
         values (?,?,?,?,?,?,1,?,?,?)`,
      )
      .run(
        id, v.danVTednu, v.receptId, v.besedilo, v.narocilo ? JSON.stringify(v.narocilo) : null, v.opomba,
        new Date().toISOString(), v.vrsta ?? null, v.tedenCikla ?? null,
      );
    return id;
  }

  async urediFiksno(id: string, v: NovaFiksnaNaloga) {
    this.db
      .prepare("update fiksne_naloge set dan_v_tednu = ?, recept_id = ?, besedilo = ?, razdelitev = ?, opomba = ?, vrsta = ?, teden_cikla = ? where id = ?")
      .run(v.danVTednu, v.receptId, v.besedilo, v.narocilo ? JSON.stringify(v.narocilo) : null, v.opomba, v.vrsta ?? null, v.tedenCikla ?? null, id);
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
         (id, datum, vrstni_red, recept_id, besedilo, razdelitev, opomba, status, fiksna_naloga_id, fiksna_datum, vloga_id, vrsta)
         values (?,?,?,?,?,?,?,'odprto',?,?, (select lastnik_vloga_id from recepti where id = ?), ?)`,
      )
      .run(
        randomUUID(), datum, n, f.receptId, f.besedilo, f.narocilo ? JSON.stringify(f.narocilo) : null, f.opomba, f.id,
        datum, f.receptId, f.vrsta ?? null,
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
    const koraki = this.db.prepare("select korak_st, faza, zacetek, konec from izvedbe_koraki where izvedba_id = ?");
    const pavze = this.db.prepare("select vrsta, zacetek, konec from pavze where izvedba_id = ?");
    const odpisi = this.db.prepare("select enota, sum(kolicina) as s from odpisi where izvedba_id = ? and razveljavljen is null group by enota");
    return vrstice.map((v) => {
      const o = odpisi.all(v.id as string) as { enota: string; s: number }[];
      return {
        izvedba: vIzvedbo(v),
        uporabnikIme: v.uporabnik_ime as string,
        receptIme: v.recept_ime as string,
        koraki: (koraki.all(v.id as string) as Vrstica[]).map((k) => ({
          korakSt: (k.korak_st as number | null) ?? null,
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

  async odstopanjaObdobja(od: string, do_: string): Promise<OdstopanjePrikaz[]> {
    return (
      this.db
        .prepare(
          `select o.*, u.ime as uporabnik_ime, r.ime as recept_ime, i.zacetek as izvedba_zacetek from odstopanja o
           join uporabniki u on u.id = o.uporabnik_id
           join izvedbe i on i.id = o.izvedba_id
           join recepti r on r.id = i.recept_id
           where o.cas >= ? and o.cas < ? order by o.cas desc`,
        )
        .all(new Date(od).toISOString(), new Date(do_).toISOString()) as Vrstica[]
    ).map(vOdstopanje);
  }

  // --- Odpisi ---------------------------------------------------------------

  async dodajOdpis(v: Omit<Odpis, "id" | "datum">): Promise<Odpis> {
    const o: Odpis = { ...v, id: randomUUID(), datum: new Date().toISOString() };
    this.db
      .prepare(
        `insert into odpisi (id, datum, uporabnik_id, izvedba_id, izdelek_ali_surovina, kolicina, enota, razlog, opomba, vrsta, surovina_id)
         values (?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(o.id, o.datum, o.uporabnikId, o.izvedbaId, o.izdelekAliSurovina, o.kolicina, o.enota, o.razlog, o.opomba, o.vrsta, o.surovinaId);
    return o;
  }

  async shraniPushNarocnino(n: PushNarocnina) {
    this.db
      .prepare(
        `insert into push_narocnine (endpoint, uporabnik_id, p256dh, auth) values (?,?,?,?)
         on conflict (endpoint) do update set uporabnik_id = excluded.uporabnik_id, p256dh = excluded.p256dh, auth = excluded.auth, aktivna = 1`,
      )
      .run(n.endpoint, n.uporabnikId, n.p256dh, n.auth);
  }

  async izklopiPushNarocnino(endpoint: string) {
    this.db.prepare("update push_narocnine set aktivna = 0 where endpoint = ?").run(endpoint);
  }

  async pushNarocnine() {
    return (this.db.prepare("select * from push_narocnine where aktivna = 1").all() as Vrstica[]).map((r) => ({
      endpoint: r.endpoint as string,
      uporabnikId: r.uporabnik_id as string,
      p256dh: r.p256dh as string,
      auth: r.auth as string,
    }));
  }

  async oznaciPushPoslano(kljuc: string) {
    return this.db.prepare("insert or ignore into push_poslano (kljuc, cas) values (?,?)").run(kljuc, new Date().toISOString()).changes > 0;
  }

  async razveljaviOdpis(id: string, uporabnikId: string) {
    const v = this.db
      .prepare("update odpisi set razveljavljen = ?, razveljavil_id = ? where id = ? and razveljavljen is null returning izvedba_id")
      .get(new Date().toISOString(), uporabnikId, id) as Vrstica | undefined;
    return v ? { izvedbaId: (v.izvedba_id as string | null) ?? null } : null;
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
           where o.razveljavljen is null and o.datum >= ? and o.datum < ? ${pogoj} order by o.datum desc`,
        )
        .all(...[new Date(od).toISOString(), new Date(do_).toISOString(), ...(uporabnikId ? [uporabnikId] : [])]) as Vrstica[]
    ).map((v) => ({ ...vOdpis(v), uporabnikIme: v.uporabnik_ime as string, receptIme: (v.recept_ime as string | null) ?? null }));
  }

  async odpisiIzvedbe(izvedbaId: string): Promise<Odpis[]> {
    return (
      this.db.prepare("select * from odpisi where izvedba_id = ? and razveljavljen is null order by datum").all(izvedbaId) as Vrstica[]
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
    vrsta: ((v.vrsta as string) ?? "surovina") as Surovina["vrsta"],
    pakiranje: v.pakiranje === null || v.pakiranje === undefined ? null : Number(v.pakiranje),
  };
}

function vCeno(v: Vrstica): CenaSurovine {
  return {
    id: v.id as string,
    surovinaId: v.surovina_id as string,
    cenaNaEnoto: (v.cena_eur as number) / (v.kolicina as number),
    veljaOd: v.velja_od as string,
    dobavitelj: (v.dobavitelj as string | null) ?? null,
    vnesel: (v.vnesel_ime as string | null) ?? null,
    vneseno: v.vneseno as string,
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
    vlogaId: (v.vloga_id as string | null) ?? null,
    vlogaIme: (v.vloga_ime as string | null) ?? null,
    privzetiLastnikId: (v.privzeti_lastnik_id as string | null) ?? null,
    privzetiLastnikIme: (v.privzeti_ime as string | null) ?? null,
    vrsta: (v.vrsta as PlanNaloga["vrsta"]) ?? null,
    narociloKupcaId: (v.narocilo_kupca_id as string | null) ?? null,
    stetje: v.stetje ? JSON.parse(v.stetje as string) : null,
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
    vrsta: (v.vrsta as "obhod" | null) ?? null,
    tedenCikla: (v.teden_cikla as number | null) ?? null,
  };
}

function vOdstopanje(v: Vrstica): OdstopanjePrikaz {
  return {
    id: v.id as string,
    izvedbaId: v.izvedba_id as string,
    izvedbaZacetek: Date.parse(v.izvedba_zacetek as string),
    uporabnikIme: v.uporabnik_ime as string,
    receptIme: v.recept_ime as string,
    korakSt: (v.korak_st as number | null) ?? null,
    kkt: v.kkt as string,
    vrednost: v.vrednost === null ? null : Number(v.vrednost),
    meja: mejeIzVrstic([v]).kktMeje?.[0] ?? null,
    narobe: v.narobe as string,
    ukrep: v.ukrep as string,
    cas: Date.parse(v.cas as string),
  };
}

function vOdpis(v: Vrstica): Odpis {
  return {
    id: v.id as string,
    datum: v.datum as string,
    uporabnikId: v.uporabnik_id as string,
    izvedbaId: (v.izvedba_id as string | null) ?? null,
    izdelekAliSurovina: v.izdelek_ali_surovina as string,
    vrsta: (v.vrsta as Odpis["vrsta"] | undefined) ?? null,
    surovinaId: (v.surovina_id as string | null) ?? null,
    kolicina: v.kolicina as number,
    enota: v.enota as Odpis["enota"],
    razlog: v.razlog as Odpis["razlog"],
    opomba: (v.opomba as string | null) ?? null,
  };
}
