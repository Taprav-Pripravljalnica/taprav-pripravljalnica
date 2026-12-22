import "server-only";
import { podatki } from "@/lib/podatki";
import type { Cikel, FiksnaNaloga, NarociloKolicine, Uporabnik } from "@/lib/podatki/tipi";
import { zaprtiNaOknu } from "@/lib/zaprtja-streznik";
import { danes, danVTednu, dodajDni, veljavenDatum, zacetekTedna } from "@/lib/datum";
import { tedenCikla } from "@/lib/vrste-nalog";
import { zabeleziPrivzetega } from "@/lib/vloge-streznik";

// Pravila za plan dela (kdo sme kaj). Vsako dejanje se preveri na strežniku.

export class NapakaPlana extends Error {}

const OBHOD = "Obhod skladišč";

async function naloga(id: string) {
  const p = await podatki();
  const n = await p.planNalogaPoId(id);
  if (!n || n.arhivirano) throw new NapakaPlana("Naloga ne obstaja več.");
  return { p, n };
}

function samoAdmin(u: Uporabnik) {
  if (u.vloga !== "admin") throw new NapakaPlana("To lahko naredi samo admin.");
}

export async function prevzemi(u: Uporabnik, id: string) {
  const { p, n } = await naloga(id);
  if (n.status !== "odprto" || !(await p.prevzemiNalogo(id, u.id))) {
    const zdaj = await p.planNalogaPoId(id);
    throw new NapakaPlana(
      zdaj?.prevzelIme ? `Nalogo je že prevzel(a) ${zdaj.prevzelIme}.` : "Naloga ni več odprta.",
    );
  }
  await zabeleziPrivzetega(p, n);
}

/** Sprosti prevzem (lastnik ali admin): naloga je spet odprta. */
export async function sprosti(u: Uporabnik, id: string) {
  const { p, n } = await naloga(id);
  if (n.prevzelId !== u.id && u.vloga !== "admin") throw new NapakaPlana("To ni tvoja naloga.");
  if (n.status !== "prevzeto") throw new NapakaPlana("Naloga je že v delu ali končana.");
  await p.posodobiNalogo(id, { status: "odprto", prevzelId: null });
}

/** Ročno »Končano« – za proste naloge (npr. čiščenje): svojo ali odprto; admin vse. */
export async function koncaj(u: Uporabnik, id: string) {
  const { p, n } = await naloga(id);
  if (u.vloga !== "admin") {
    if (n.status !== "odprto" && n.prevzelId !== u.id) throw new NapakaPlana("To ni tvoja naloga.");
    if (n.receptId) throw new NapakaPlana("Naloga z receptom se konča ob koncu izvedbe recepta.");
  }
  if (n.status === "koncano") return;
  if (n.vrsta === "obhod") throw new NapakaPlana("Obhod se konča, ko shraniš štetje.");
  if (n.vrsta === "izdaja") throw new NapakaPlana("Izdaja se konča, ko vpišeš izdano količino.");
  await zabeleziPrivzetega(p, n);
  await p.posodobiNalogo(id, {
    status: "koncano",
    koncalId: u.id,
    ...(n.prevzelId ? {} : { prevzelId: u.id }),
  });
}

/** Sekund po ✓, ko sme »Razveljavi« še oseba, ki je nalogo končala (trak v planu jo kaže manj časa). */
export const RAZVELJAVI_S = 60;

/** »Razveljavi« takoj po ✓: prosta naloga gre nazaj v prejšnje stanje (odprto ali prevzeto). Admin vedno. */
export async function vrniKoncano(u: Uporabnik, id: string, prejsnje: unknown) {
  const { p, n } = await naloga(id);
  if (n.status !== "koncano" || n.receptId || n.vrsta) throw new NapakaPlana("Te naloge ni mogoče vrniti.");
  if (u.vloga !== "admin" && (n.koncalId !== u.id || Date.now() - (n.koncalCas ?? 0) > RAZVELJAVI_S * 1000))
    throw new NapakaPlana("Razveljaviti je mogoče samo takoj po potrditvi; vprašaj admina.");
  await p.posodobiNalogo(
    id,
    prejsnje === "odprto" ? { status: "odprto", prevzelId: null, koncalId: null } : { status: "prevzeto", koncalId: null },
  );
}

export async function dodeli(u: Uporabnik, id: string, komu: string) {
  samoAdmin(u);
  const { p, n } = await naloga(id);
  if (n.status !== "odprto" && n.status !== "prevzeto") throw new NapakaPlana("Naloga je že v delu ali končana.");
  const oseba = await p.uporabnikPoId(komu);
  if (!oseba?.aktiven) throw new NapakaPlana("Ta oseba ne obstaja.");
  await zabeleziPrivzetega(p, n);
  await p.posodobiNalogo(id, { status: "prevzeto", prevzelId: komu });
}

/** Nova količina naloge z receptom, dokler se delo ne začne. */
export async function spremeniKolicino(u: Uporabnik, id: string, narocilo: unknown) {
  samoAdmin(u);
  const { p, n } = await naloga(id);
  if (!n.receptId) throw new NapakaPlana("Ta naloga nima recepta.");
  if (n.status !== "odprto" && n.status !== "prevzeto") throw new NapakaPlana("Naloga je že v delu ali končana.");
  await p.posodobiNalogo(id, { narocilo: preveriNarocilo(narocilo) });
}

/** Odstrani iz plana = arhiviraj (nič se ne briše). Naloge v delu ni mogoče odstraniti. */
export async function odstrani(u: Uporabnik, id: string) {
  samoAdmin(u);
  const { p, n } = await naloga(id);
  if (n.status === "v_delu" || n.status === "na_cakanju") throw new NapakaPlana("Naloga je v delu – uporabi »Razveljavi«.");
  await p.arhivirajPlanNalogo(id, u.id);
}

/** »Kot da se ni naredilo«: izvedbe se prekličejo, naloga gre iz plana. V delu: lastnik ali admin; končana: admin. */
export async function razveljavi(u: Uporabnik, id: string) {
  const { p, n } = await naloga(id);
  if (n.status === "v_delu" || n.status === "na_cakanju") {
    if (n.prevzelId !== u.id) samoAdmin(u);
  } else if (n.status === "koncano") samoAdmin(u);
  else throw new NapakaPlana("Delo se še ni začelo – uporabi »Odstrani«.");
  // štetje ostane dejstvo, izdaja se stornira pri izdajah
  if (n.vrsta) throw new NapakaPlana("Štetje popravi z novim obhodom, izdajo pa stornaj pri izdajah.");
  await p.razveljaviIzvedbeNaloge(id, u.id);
  await p.arhivirajPlanNalogo(id, u.id);
}

function preveriNarocilo(x: unknown): NarociloKolicine | null {
  if (!x || typeof x !== "object") return null;
  const n = x as Record<string, unknown>;
  if (n.nacin !== "sarze" && n.nacin !== "kg" && n.nacin !== "embalaza") return null;
  const stevilo = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined);
  const kosi: Record<string, number> = {};
  if (n.kosi && typeof n.kosi === "object") {
    for (const [k, v] of Object.entries(n.kosi as Record<string, unknown>)) {
      const s = stevilo(v);
      if (s !== undefined && /^[a-z0-9_]{1,40}$/.test(k)) kosi[k] = Math.floor(s);
    }
  }
  return { nacin: n.nacin, sarze: stevilo(n.sarze), kg: stevilo(n.kg), kosi };
}

export async function dodaj(
  u: Uporabnik,
  v: { datum: unknown; receptId: unknown; besedilo: unknown; narocilo: unknown; opomba: unknown; vrsta?: unknown },
) {
  samoAdmin(u);
  if (!veljavenDatum(v.datum)) throw new NapakaPlana("Izberi datum.");
  const p = await podatki();
  const obhod = v.vrsta === "obhod";
  const receptId = !obhod && typeof v.receptId === "string" && v.receptId ? v.receptId : null;
  const besedilo = obhod ? OBHOD : typeof v.besedilo === "string" ? v.besedilo.trim().slice(0, 300) : "";
  if (!receptId && !besedilo) throw new NapakaPlana("Izberi recept ali vpiši nalogo.");
  if (receptId) {
    const r = await p.receptPoId(receptId);
    if (!r?.aktiven) throw new NapakaPlana("Recept ne obstaja.");
  }
  const opomba = typeof v.opomba === "string" ? v.opomba.trim().slice(0, 500) : "";
  return p.dodajPlanNalogo({
    vrsta: obhod ? "obhod" : null,
    datum: v.datum,
    receptId,
    besedilo: receptId ? null : besedilo,
    narocilo: receptId ? preveriNarocilo(v.narocilo) : null,
    opomba: opomba || null,
  });
}

// --- Tedenski plan in fiksne naloge -------------------------------------------

const FIKSNE_TEDNOV_NAPREJ = 8;

/**
 * Fiksne naloge samodejno doda v plan za dneve od danes do »do_« (vključno).
 * Za pretekle dni in več kot 8 tednov naprej se nič ne dodaja. Varno za večkratni klic.
 * Brez prijave (u = null) ne zapiše ničesar: ogled plana je odprt vsakomur.
 */
export async function zagotoviFiksne(u: Uporabnik | null, od: string, do_: string, danesDatum: string): Promise<number> {
  if (!u) return 0;
  const meja = dodajDni(zacetekTedna(danesDatum), 7 * FIKSNE_TEDNOV_NAPREJ + 6);
  const zadnji = do_ < meja ? do_ : meja;
  const p = await podatki();
  const fiksne = (await p.seznamFiksnih()).filter((f) => f.aktivna);
  if (!fiksne.length) return 0;
  const cikel = fiksne.some((f) => f.tedenCikla) ? (await p.nastavitve()).cikel : null;
  const veljaTeden = (f: FiksnaNaloga, d: string) => !f.tedenCikla || (!!cikel && tedenCikla(d, cikel) === f.tedenCikla);
  const zaprti = await zaprtiNaOknu(p, od, zadnji); // na zaprte dneve se fiksne naloge ne dodajo
  let dodanih = 0;
  const prvi = od < danesDatum ? danesDatum : od;
  if (prvi > zadnji) return 0;
  // že dodane (tudi arhivirane in prestavljene) preskočimo; podvajanje prepreči tudi baza
  const ze = await p.fiksneNaDneh(prvi, zadnji);
  for (let d = prvi; d <= zadnji; d = dodajDni(d, 1)) {
    if (zaprti.has(d)) continue;
    const dan = danVTednu(d);
    for (const f of fiksne.filter((x) => x.danVTednu === dan && veljaTeden(x, d))) {
      if (ze.has(`${f.id}|${d}`)) continue;
      if (await p.dodajIzFiksne(f, d)) dodanih++;
    }
  }
  return dodanih;
}

/** Premik nalog (drag and drop): za vsak spremenjen dan nov vrstni red. Samo admin. */
export async function razporedi(u: Uporabnik, spremembe: unknown) {
  samoAdmin(u);
  if (!Array.isArray(spremembe) || spremembe.length === 0 || spremembe.length > 14)
    throw new NapakaPlana("Neveljavna sprememba.");
  const p = await podatki();
  const preverjene: { datum: string; ids: string[] }[] = [];
  for (const x of spremembe) {
    const { datum, ids } = (x ?? {}) as { datum?: unknown; ids?: unknown };
    if (!veljavenDatum(datum) || !Array.isArray(ids) || ids.length > 200) throw new NapakaPlana("Neveljavna sprememba.");
    for (const id of ids) {
      const n = typeof id === "string" ? await p.planNalogaPoId(id) : null;
      if (!n || n.arhivirano) throw new NapakaPlana("Naloga ne obstaja več.");
      if (n.datum !== datum && n.status !== "odprto" && n.status !== "prevzeto")
        throw new NapakaPlana(`»${n.receptIme ?? n.besedilo}« je v delu ali končana – ne more na drug dan.`);
    }
    preverjene.push({ datum, ids: ids as string[] });
  }
  for (const d of preverjene) await p.razporediDan(d.datum, d.ids);
}

type VnosFiksne = { danVTednu: unknown; receptId: unknown; besedilo: unknown; narocilo: unknown; opomba: unknown; vrsta?: unknown; tedenCikla?: unknown; poPotrebi?: unknown };

/** Preveri vnos in ga pripravi za shranjevanje (skupno za dodajanje in urejanje). */
async function preveriFiksno(u: Uporabnik, v: VnosFiksne) {
  samoAdmin(u);
  const dan = Number(v.danVTednu);
  if (!Number.isInteger(dan) || dan < 1 || dan > 7) throw new NapakaPlana("Izberi dan v tednu.");
  const p = await podatki();
  const obhod = v.vrsta === "obhod";
  const receptId = !obhod && typeof v.receptId === "string" && v.receptId ? v.receptId : null;
  const besedilo = obhod ? OBHOD : typeof v.besedilo === "string" ? v.besedilo.trim().slice(0, 300) : "";
  if (!receptId && !besedilo) throw new NapakaPlana("Izberi recept ali vpiši nalogo.");
  if (receptId && !(await p.receptPoId(receptId))?.aktiven) throw new NapakaPlana("Recept ne obstaja.");
  const opomba = typeof v.opomba === "string" ? v.opomba.trim().slice(0, 500) : "";
  let teden: number | null = null;
  if (v.tedenCikla !== undefined && v.tedenCikla !== null) {
    const cikel = await preberiCikel();
    teden = Number(v.tedenCikla);
    if (!Number.isInteger(teden) || teden < 1 || teden > cikel.tednov) throw new NapakaPlana("Izberi teden cikla.");
    // prvi vpis v cikel: shrani privzeti začetek, da se tedni ne premikajo
    if (!(await p.nastavitve()).cikel) await shraniCikelBrezPreverjanja(u, cikel);
  }
  return {
    tedenCikla: teden,
    vrsta: obhod ? ("obhod" as const) : null,
    danVTednu: dan,
    receptId,
    besedilo: receptId ? null : besedilo,
    narocilo: receptId ? preveriNarocilo(v.narocilo) : null,
    opomba: opomba || null,
    poPotrebi: !!receptId && v.poPotrebi === true,
  };
}

export async function dodajFiksno(u: Uporabnik, v: VnosFiksne) {
  const nova = await preveriFiksno(u, v);
  return (await podatki()).dodajFiksno(nova);
}

/** Spremeni predlogo naprej; že ustvarjene naloge v planu ostanejo, kot so (tudi pri premiku na drug dan). */
export async function urediFiksno(u: Uporabnik, id: string, v: VnosFiksne) {
  const nova = await preveriFiksno(u, v);
  const p = await podatki();
  if (!(await p.seznamFiksnih()).some((f) => f.id === id)) throw new NapakaPlana("Fiksna naloga ne obstaja.");
  await p.urediFiksno(id, nova);
}

/** Arhiv namesto brisanja: neaktivna fiksna naloga se ne dodaja več. */
export async function nastaviFiksno(u: Uporabnik, id: string, aktivna: boolean) {
  samoAdmin(u);
  const p = await podatki();
  if (!(await p.seznamFiksnih()).some((f) => f.id === id)) throw new NapakaPlana("Fiksna naloga ne obstaja.");
  await p.nastaviFiksnoAktivno(id, aktivna);
}

// --- Cikel --------------------------------------------------------------------

/** Nastavitev cikla; dokler ni shranjena: 6 tednov, ta teden je prvi. */
export async function preberiCikel(): Promise<Cikel> {
  return (await (await podatki()).nastavitve()).cikel ?? { tednov: 6, zacetek: zacetekTedna(danes()), prosti: [] };
}

async function shraniCikelBrezPreverjanja(u: Uporabnik, cikel: Cikel) {
  const p = await podatki();
  await p.shraniNastavitve({ ...(await p.nastavitve()), cikel }, u.id);
}

/** Dolžina cikla, kateri teden je zdaj in prosti (rezervni) dnevi. */
export async function shraniCikel(u: Uporabnik, v: { tednov: unknown; trenutni: unknown; prosti: unknown }) {
  samoAdmin(u);
  const tednov = Number(v.tednov);
  if (!Number.isInteger(tednov) || tednov < 1 || tednov > 52) throw new NapakaPlana("Cikel ima od 1 do 52 tednov.");
  const trenutni = Number(v.trenutni);
  if (!Number.isInteger(trenutni) || trenutni < 1 || trenutni > tednov)
    throw new NapakaPlana("Trenutni teden mora biti znotraj cikla.");
  const prosti = (Array.isArray(v.prosti) ? v.prosti : [])
    .map((x) => ({ teden: Number(x?.teden), dan: Number(x?.dan) }))
    .filter((x) => Number.isInteger(x.teden) && x.teden >= 1 && x.teden <= tednov && Number.isInteger(x.dan) && x.dan >= 1 && x.dan <= 7);
  await shraniCikelBrezPreverjanja(u, { tednov, zacetek: dodajDni(zacetekTedna(danes()), -7 * (trenutni - 1)), prosti });
}

/**
 * Uvoz stalnih in cikličnih nalog iz datoteke: »cikel_naslednji_teden;N«, nato »teden_cikla;dan;ime;kg«.
 * Ime, ki je enako aktivnemu receptu, postane naloga z receptom (brez kg: 1 batch). Obstoječih ne podvoji.
 */
export async function uvoziPlan(u: Uporabnik, besedilo: unknown) {
  samoAdmin(u);
  const vrstice = String(besedilo ?? "").replace(/^\uFEFF/, "").split(/\r?\n/).map((v) => v.split(";").map((x) => x.trim()));
  const naslednji = vrstice[0]?.[0] === "cikel_naslednji_teden" ? Number(vrstice[0][1]) : NaN;
  if (!Number.isInteger(naslednji)) throw new NapakaPlana("To ni datoteka s planom (plan-uvoz.csv).");
  const naloge = vrstice.slice(2).filter((v) => v[2]).map(([teden, dan, ime, kg]) => ({
    tedenCikla: teden ? Number(teden) : null,
    danVTednu: Number(dan),
    ime,
    kg: kg ? Number(kg.replace(",", ".")) : null,
  }));
  if (!naloge.length || naloge.length > 300) throw new NapakaPlana("Datoteka nima nalog ali jih ima preveč.");

  const p = await podatki();
  const cikel = await preberiCikel();
  // vse preveri pred prvim zapisom, da napaka v datoteki ne pusti polovičnega uvoza
  for (const n of naloge) {
    if (!Number.isInteger(n.danVTednu) || n.danVTednu < 1 || n.danVTednu > 7) throw new NapakaPlana(`Napačen dan pri »${n.ime}«.`);
    if (n.tedenCikla !== null && !(Number.isInteger(n.tedenCikla) && n.tedenCikla >= 1 && n.tedenCikla <= cikel.tednov))
      throw new NapakaPlana(`Napačen teden cikla pri »${n.ime}«.`);
    if (n.kg !== null && !(n.kg > 0)) throw new NapakaPlana(`Napačna količina pri »${n.ime}«.`);
  }
  // že nastavljenega cikla ne prestavi
  if (!(await p.nastavitve()).cikel) {
    const zdaj = ((naslednji - 2 + cikel.tednov) % cikel.tednov) + 1;
    await shraniCikel(u, { tednov: cikel.tednov, trenutni: zdaj, prosti: [] });
  }

  const recepti = new Map((await p.seznamReceptov()).filter((r) => r.aktiven).map((r) => [r.ime.toLowerCase(), r.id]));
  const kljuc = (teden: number | null | undefined, dan: number, kaj: string) => `${teden ?? ""}|${dan}|${kaj.toLowerCase()}`;
  const obstojece = new Set((await p.seznamFiksnih()).map((f) => kljuc(f.tedenCikla, f.danVTednu, f.receptId ?? f.besedilo ?? "")));
  let dodanih = 0;
  const brezRecepta = new Set<string>();
  for (const n of naloge) {
    const receptId = recepti.get(n.ime.toLowerCase()) ?? null;
    if (!receptId) brezRecepta.add(n.ime);
    const k = kljuc(n.tedenCikla, n.danVTednu, receptId ?? n.ime);
    if (obstojece.has(k)) continue;
    await dodajFiksno(u, {
      danVTednu: n.danVTednu,
      tedenCikla: n.tedenCikla,
      receptId,
      besedilo: n.ime,
      narocilo: n.kg ? { nacin: "kg", kg: n.kg } : { nacin: "sarze", sarze: 1 },
      opomba: "",
    });
    obstojece.add(k);
    dodanih++;
  }
  return { dodanih, preskocenih: naloge.length - dodanih, brezRecepta: [...brezRecepta] };
}
