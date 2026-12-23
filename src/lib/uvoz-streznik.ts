import "server-only";
import { podatki } from "@/lib/podatki";
import type { Korak, Recept, ReceptVsebina, Sestavina, Uporabnik } from "@/lib/podatki/tipi";
import { kljucIzImena, razlikeVerzij } from "@/lib/recept-urejanje";
import { prenesiPrevode } from "@/lib/prevod-recepta";
import { pripraviUvoz, type UvozIzdelek, type UvozPodatki } from "@/lib/uvoz";
import type { Listi } from "@/lib/xlsx";

// Uvoz receptov – samo admin. Ponovljiv: posodobi po Izdelek ID in Korak ID, nič ne briše.

export class NapakaUvoza extends Error {}

export interface PovzetekUvoza {
  novi: string[];
  posodobljeni: string[];
  nespremenjeni: number;
  sestavin: number;
  korakov: number;
  meritev: number;
  noveSurovine: string[];
  noviStroji: string[];
  kapacitete: string[]; // koraki z ozkim grlom, kjer manjka zasedena kapaciteta
  opozorila: string[];
}

const mala = (x: string) => x.trim().toLocaleLowerCase("sl");

/** zapisi = false: samo povzetek, baza ostane nespremenjena. */
export async function uvozi(u: Uporabnik, listi: Listi, zapisi: boolean): Promise<PovzetekUvoza> {
  if (u.vloga !== "admin") throw new NapakaUvoza("To lahko naredi samo admin.");
  let uvoz: UvozPodatki;
  try {
    uvoz = pripraviUvoz(listi);
  } catch (e) {
    throw new NapakaUvoza((e as Error).message);
  }
  const p = await podatki();
  const povzetek: PovzetekUvoza = {
    novi: [],
    posodobljeni: [],
    nespremenjeni: 0,
    sestavin: uvoz.izdelki.reduce((a, i) => a + i.sestavine.length, 0),
    korakov: uvoz.izdelki.reduce((a, i) => a + i.koraki.length, 0),
    meritev: uvoz.meritve.length,
    noveSurovine: [],
    noviStroji: [],
    kapacitete: [],
    opozorila: uvoz.opozorila,
  };

  const surovine = new Map((await p.seznamSurovin()).map((s) => [mala(s.ime), s]));
  const vKosih = new Set<string>();
  const surovina = async (ime: string, alergeni: string[]) => {
    const s = surovine.get(mala(ime));
    if (s) {
      if (s.enota === "kos") vKosih.add(s.ime);
      return s;
    }
    const nova = { ime, enota: "g" as const, kategorija: null, alergeni, opomba: null, prevodi: {} };
    const dodana = zapisi ? await p.dodajSurovino(nova) : { ...nova, id: ime, aktivna: true, vrsta: "surovina" as const, pakiranje: null };
    surovine.set(mala(ime), dodana);
    povzetek.noveSurovine.push(ime);
    return dodana;
  };
  const stroji = new Map((await p.seznamOpreme()).map((o) => [mala(o.ime), o.id]));
  const stroj = async (ime: string) => {
    let id = stroji.get(mala(ime));
    if (id) return id;
    // 8 ur na dan je začetna vrednost, admin jo popravi v Admin → Oprema.
    id = zapisi ? await p.shraniOpremo({ ime, ureNaDan: 8, nadomestekId: null, aktivna: true, vrsta: "ozko_grlo" }) : ime;
    stroji.set(mala(ime), id);
    povzetek.noviStroji.push(ime);
    return id;
  };

  /** Tabela določa sestavine in korake; česar v tabeli ni (embalaža, prevodi …), ostane. */
  const vsebina = async (i: UvozIzdelek, stari: Recept | null, zeUvozen: boolean): Promise<ReceptVsebina> => {
    const zasedeni = (stari?.embalaza ?? []).map((e) => e.kljuc);
    const stareSestavine = [...(stari?.sestavine ?? [])];
    const sestavine: Sestavina[] = [];
    for (const s of i.sestavine) {
      const su = await surovina(s.ime, s.alergeni);
      const j = stareSestavine.findIndex((x) => mala(x.ime) === mala(su.ime) && !zasedeni.includes(x.kljuc));
      const stara = j >= 0 ? stareSestavine.splice(j, 1)[0] : null;
      const kljuc = stara ? stara.kljuc : kljucIzImena(s.ime, [...zasedeni, ...stareSestavine.map((x) => x.kljuc)]);
      zasedeni.push(kljuc);
      const skupina = s.skupina ?? stara?.skupina;
      sestavine.push({
        kljuc, surovinaId: su.id, ime: su.ime, kolicinaG: s.g,
        ...(skupina ? { skupina } : {}),
        ...(stara?.korakKljuc ? { korakKljuc: stara.korakKljuc } : {}), // povezavo na korak ureja admin v aplikaciji
      });
    }

    const stariKoraki = new Map((stari?.koraki ?? []).map((k) => [k.kljuc, k]));
    const koraki: Korak[] = [];
    for (const k of i.koraki) {
      const s = stariKoraki.get(k.kljuc);
      const minStroja = k.stdCasMin ?? k.cakanjeMin;
      const opremaId = s?.opremaId ?? (k.stroj && minStroja ? await stroj(k.stroj) : null);
      if (s && s.besedilo !== k.besedilo)
        povzetek.opozorila.push(`${i.ime}: besedilo koraka ${k.kljuc} se v tabeli razlikuje od aplikacije; ostane besedilo iz aplikacije.`);
      const kktEnaki = s && JSON.stringify(s.kkt) === JSON.stringify(k.kkt);
      koraki.push({
        kljuc: k.kljuc,
        faza: k.faza,
        besedilo: s ? s.besedilo : k.besedilo, // obstoječi korak: besedilo iz aplikacije (dogovor 20. 12.)
        pogoj: s?.pogoj ?? null,
        timerMin: k.cakanjeMin ?? s?.timerMin ?? null,
        videoUrl: s?.videoUrl ?? null,
        stdCasMin: k.stdCasMin ?? s?.stdCasMin ?? null,
        kkt: k.kkt,
        ...(kktEnaki && s.kktMeje ? { kktMeje: s.kktMeje } : {}),
        opremaId,
        opremaMin: opremaId ? (s?.opremaMin ?? minStroja) : null,
        opremaKolicina: s?.opremaKolicina ?? null,
        tip: k.tip,
        minOseb: k.minOseb,
        skaliranje: s?.skaliranje ?? (k.tip === "cakanje" ? "fiksno" : "sorazmerno"),
        predTem: k.predTem,
        vzporedno: k.vzporedno,
        cakanjeDlje: k.cakanjeDlje || !!s?.cakanjeDlje, // v aplikaciji označen nov dan ostane
      });
    }
    // Koraki, ki jih je admin dodal v aplikaciji (nimajo Korak ID), ostanejo na koncu.
    if (zeUvozen) koraki.push(...(stari?.koraki ?? []).filter((k) => !/^[A-Z]{3}-/.test(k.kljuc ?? "")));

    // Povezave na korake veljajo samo, če korak po uvozu še obstaja.
    const obstaja = new Set(koraki.map((k) => k.kljuc));
    const veljavna = (k?: string | null) => (k && obstaja.has(k) ? k : null);
    for (const s of sestavine) if (s.korakKljuc && !veljavna(s.korakKljuc)) delete s.korakKljuc;
    const embalaza = (stari?.embalaza ?? []).map(({ korakKljuc, ...e }) => ({ ...e, ...(veljavna(korakKljuc) ? { korakKljuc } : {}) }));

    // Standardni čas faze samo, če imajo čas vsi aktivni koraki te faze.
    const cas = (faza: Korak["faza"], prej: number) => {
      const a = i.koraki.filter((k) => k.faza === faza && k.tip === "aktivno");
      return a.length && a.every((k) => k.stdCasMin !== null) ? Math.round(a.reduce((x, k) => x + k.stdCasMin!, 0) * 10) / 10 : prej;
    };
    const nova: ReceptVsebina = {
      stevilka: stari?.stevilka ?? null,
      ime: i.ime,
      kategorija: i.kategorija ?? stari?.kategorija ?? null,
      osnovnaSarzaG: i.osnovnaSarzaG,
      izgubePct: stari?.izgubePct ?? 0,
      rokUporabeDni: i.rokUporabeDni ?? stari?.rokUporabeDni ?? null,
      shranjevanje: i.shranjevanje ?? stari?.shranjevanje ?? null,
      skladisce: i.skladisce ?? stari?.skladisce ?? null,
      alergeni: i.alergeni,
      stdCasPripravaMin: stari?.stdCasPripravaMin ?? 0,
      stdCasDeloMin: cas("delo", stari?.stdCasDeloMin ?? 0),
      stdCasPospravljanjeMin: cas("pospravljanje", stari?.stdCasPospravljanjeMin ?? 0),
      aktiven: stari?.aktiven ?? true,
      lastnikVlogaId: stari?.lastnikVlogaId ?? null,
      vrstaNaloge: stari?.vrstaNaloge ?? null,
      sarzaMinKg: stari?.sarzaMinKg ?? null,
      sarzaMaxKg: stari?.sarzaMaxKg ?? null,
      najzgodnejeDan: stari?.najzgodnejeDan ?? null,
      skupina: stari?.skupina ?? null,
      sestavine,
      pripomocki: [...new Set([...i.pripomocki, ...(stari?.pripomocki ?? [])])],
      kktPredZacetkom: stari?.kktPredZacetkom ?? [],
      embalaza,
      koraki,
      prevodi: {},
    };
    // Prevodi se prenesejo po slovenskem besedilu, ne po vrstnem redu.
    return stari ? { ...nova, prevodi: prenesiPrevode(stari, nova) } : nova;
  };

  const povezave = new Map((await p.uvozPovezave()).map((x) => [x.izdelekId, x.receptId]));
  const poImenu = new Map((await p.seznamReceptov()).map((r) => [mala(r.ime), r.id]));
  const recepti = new Map<string, { id: string; verzija: number }>();

  for (const i of uvoz.izdelki) {
    const povezan = povezave.get(i.izdelekId);
    const id = povezan ?? poImenu.get(mala(i.ime));
    const stari = id ? await p.receptPoId(id) : null;
    const nova = await vsebina(i, stari, !!povezan);
    for (const k of nova.koraki) {
      if (k.opremaId && !k.opremaKolicina) povzetek.kapacitete.push(`${i.ime}: ${k.besedilo.slice(0, 60)}`);
    }
    const enako = !!stari && razlikeVerzij(stari, nova)[0] === "Brez vsebinskih sprememb.";
    if (!stari) povzetek.novi.push(i.ime);
    else if (enako) povzetek.nespremenjeni++;
    else povzetek.posodobljeni.push(i.ime);
    if (!zapisi) continue;
    const r = enako ? stari : await p.shraniRecept(nova, u.id, stari?.id);
    await p.shraniUvozPovezavo(i.izdelekId, r.id);
    recepti.set(i.izdelekId, { id: r.id, verzija: r.trenutnaVerzija });
  }
  if (vKosih.size) povzetek.opozorila.push(`V šifrantu so v kosih, recept pa jih navaja v gramih: ${[...vKosih].join(", ")}.`);

  if (zapisi) {
    await p.shraniUvozeneMeritve(
      uvoz.meritve.flatMap(({ izdelekId, ...m }) => {
        const r = recepti.get(izdelekId);
        return r ? [{ ...m, receptId: r.id, verzija: r.verzija }] : [];
      }),
    );
  }
  return povzetek;
}
