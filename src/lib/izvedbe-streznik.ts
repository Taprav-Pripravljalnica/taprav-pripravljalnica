import "server-only";
import { randomUUID } from "node:crypto";
import { danes, polnocLjubljana } from "@/lib/datum";
import { podatki, vTransakciji } from "@/lib/podatki";
import type { IzvedbaPodatki, Uporabnik, VrstaOdpisa } from "@/lib/podatki/tipi";
import {
  casDogodkaNaStrezniku,
  naCakanju,
  stanjeIzDnevnika,
  stojiCezNoc,
  vDogodek,
  type Dogodek,
  type DogodekVsebina,
} from "@/lib/izvedba";
import { dneviKorakov } from "@/lib/osnutek";
import { zabeleziPrivzetega } from "@/lib/vloge-streznik";
import { preracunaj, razlogCakanja, type Narocilo } from "@/lib/preracun";
import { SL as B } from "@/lib/besedila";
import { posnemiStrosekVarno } from "@/lib/stroski-izvedb-streznik";

// Strežniški del izvedbe: preveri lastništvo, zapiše dogodke s časom
// strežnika in iz dnevnika izračuna korake, pavze in izplen.

export class NapakaIzvedbe extends Error {}

const FAZE = ["priprava", "delo", "pospravljanje"];
const PAVZE = ["malica", "pavza", "drugo"];

function stevilo(x: unknown): x is number {
  return typeof x === "number" && Number.isFinite(x);
}

const minute = (x: unknown): x is number => stevilo(x) && x > 0 && x <= 24 * 60;

function preveriPomocnika(x: unknown) {
  const o = x as { id?: unknown; ime?: unknown; min?: unknown } | null;
  if (typeof o?.id !== "string" || typeof o.ime !== "string" || !(o.min === null || minute(o.min))) return [];
  return [{ id: o.id.slice(0, 50), ime: o.ime.slice(0, 100), min: o.min }];
}

function preveriOdsotnost(x: unknown) {
  const o = x as { min?: unknown; korakSt?: unknown } | null | undefined;
  if (!minute(o?.min) || !(o.korakSt === null || Number.isInteger(o.korakSt))) return {};
  return { odsoten: { min: o.min, korakSt: o.korakSt as number | null } };
}

/** Izplen iz vnosa: kosi po embalaži (cela števila ≥ 0) in/ali teža. */
function preveriIzplen(d: Record<string, unknown>) {
  const kosi =
    d.izplenKosi && typeof d.izplenKosi === "object"
      ? Object.fromEntries(
          Object.entries(d.izplenKosi as Record<string, unknown>)
            .filter(([, n]) => stevilo(n) && n >= 0)
            .map(([k, n]) => [k, Math.floor(n as number)]),
        )
      : null;
  return { izplenKosi: kosi, izplenG: stevilo(d.izplenG) && d.izplenG >= 0 ? d.izplenG : null };
}

/**
 * Izplen ob zaključku mora vpisati človek (plan ni privzet): vsaka embalaža s planom nad 0 mora imeti vpisano število
 * (0 velja, če je vpisan), pri embalaži s planom 0 prazno velja 0; brez embalaže mora biti vpisana teža.
 */
function zahtevajIzplen(embalaza: { kljuc: string; kosi: number }[], vnos: unknown) {
  const { izplenKosi, izplenG } = preveriIzplen((vnos ?? {}) as Record<string, unknown>);
  if (!embalaza.length) {
    if (izplenG === null) throw new NapakaIzvedbe("Vpiši izplen.");
    return { izplenKosi: null, izplenG };
  }
  const kosi: Record<string, number> = {};
  for (const e of embalaza) {
    const n = izplenKosi?.[e.kljuc];
    if (n === undefined && e.kosi > 0) throw new NapakaIzvedbe("Vpiši izplen.");
    kosi[e.kljuc] = n ?? 0;
  }
  return { izplenKosi: kosi, izplenG: null };
}

/** Preveri obliko dogodka, ki ga je poslala naprava. */
export function preveriDogodek(x: unknown): Dogodek | null {
  if (!x || typeof x !== "object") return null;
  const d = x as Record<string, unknown>;
  if (typeof d.id !== "string" || !/^[0-9a-f-]{36}$/i.test(d.id)) return null;
  if (!stevilo(d.zapSt) || !stevilo(d.cas)) return null;
  const osnova = { id: d.id, zapSt: Math.floor(d.zapSt), cas: d.cas };
  let v: DogodekVsebina | null = null;
  switch (d.vrsta) {
    case "zacni_delo":
      v = {
        vrsta: "zacni_delo",
        ...(Array.isArray(d.kljukice) ? { kljukice: d.kljukice.map(String).slice(0, 200) } : {}),
      };
      break;
    case "nadaljuj":
    case "zakljucek":
    case "preklici":
      v = { vrsta: d.vrsta };
      break;
    case "zacni_korak":
      if (stevilo(d.korakSt) && FAZE.includes(d.faza as string))
        v = { vrsta: "zacni_korak", korakSt: d.korakSt, faza: d.faza as "delo" };
      break;
    case "koncaj_korak":
      if (stevilo(d.korakSt) && Array.isArray(d.kkt))
        v = { vrsta: "koncaj_korak", korakSt: d.korakSt, kkt: d.kkt.map(String).slice(0, 50) };
      break;
    case "odstopanje": {
      const celo = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
      const narobe = typeof d.narobe === "string" ? d.narobe.trim().slice(0, 1000) : "";
      const ukrep = typeof d.ukrep === "string" ? d.ukrep.trim().slice(0, 1000) : "";
      if ((d.korakSt === null || celo(d.korakSt)) && celo(d.kktSt) && narobe && ukrep)
        v = {
          vrsta: "odstopanje",
          korakSt: d.korakSt as number | null,
          kktSt: d.kktSt as number,
          vrednost: stevilo(d.vrednost) ? d.vrednost : null,
          narobe,
          ukrep,
        };
      break;
    }
    case "na_cakanje":
      if (stevilo(d.minut) && d.minut >= 1 && d.minut <= 24 * 60)
        v = {
          vrsta: "na_cakanje",
          minut: Math.round(d.minut),
          razlog: typeof d.razlog === "string" ? d.razlog.trim().slice(0, 100) : "",
        };
      break;
    case "pavza":
      if (PAVZE.includes(d.tip as string)) v = { vrsta: "pavza", tip: d.tip as "malica", ...(d.zaNazaj === true ? { zaNazaj: true as const } : {}) };
      break;
    case "koncaj": {
      v = {
        vrsta: "koncaj",
        ...preveriIzplen(d),
        komentar: typeof d.komentar === "string" ? d.komentar.slice(0, 2000) : "",
        ...(Array.isArray(d.pomocniki) ? { pomocniki: d.pomocniki.slice(0, 10).flatMap(preveriPomocnika) } : {}),
        ...preveriOdsotnost(d.odsoten),
        ...(d.casNeStej === true ? { casNeStej: true } : {}),
      };
      break;
    }
  }
  return v ? { ...v, ...osnova } : null;
}


/** Naenkrat teče samo ena naloga; ostale morajo biti na premoru ali na čakanju. */
export async function aktivnaIzvedba(u: Uporabnik, razenId?: string) {
  const p = await podatki();
  for (const i of await p.odprteIzvedbeUporabnika(u.id)) {
    if (i.status === "na_cakanju" || i.id === razenId) continue;
    if (stanjeIzDnevnika(i.zacetek, (await p.dogodkiIzvedbe(i.id)).map(vDogodek)).vPavzi) continue;
    return { id: i.id, recept: await p.receptPoId(i.receptId) };
  }
  return null;
}

/**
 * Priprava, zapuščena pred »Naprej« na pripravi (odhod z zaslona = premor), se ob novem začetku istega recepta
 * oziroma iste naloge prekliče; sicer je recept v teku večkrat. Začeto delo in čakanje ostaneta.
 */
async function prekliciZapuscenoPripravo(p: Awaited<ReturnType<typeof podatki>>, u: Uporabnik, receptId: string, planNalogaId: string | null) {
  for (const i of await p.odprteIzvedbeUporabnika(u.id)) {
    if (i.status !== "priprava" || i.receptId !== receptId || i.planNalogaId !== planNalogaId) continue;
    const dnevnik = (await p.dogodkiIzvedbe(i.id)).map(vDogodek);
    if (!stanjeIzDnevnika(i.zacetek, dnevnik).vPavzi) continue;
    const zapSt = Math.max(...dnevnik.map((d) => d.zapSt)) + 1;
    await zapisiDogodke(u, i.id, [{ id: randomUUID(), zapSt, vrsta: "preklici", cas: Date.now() }]);
  }
}

export async function zacniIzvedbo(
  u: Uporabnik,
  receptId: string,
  narocilo: Narocilo,
  planNalogaId: string | null = null,
) {
  const p = await podatki();
  const recept = await p.receptPoId(receptId);
  if (!recept || !recept.aktiven) throw new NapakaIzvedbe("Recept ne obstaja.");

  const aktivna = await aktivnaIzvedba(u);
  if (aktivna) throw new NapakaIzvedbe(B.izvedba.zeAktivna(aktivna.recept?.ime ?? "recept"));
  await prekliciZapuscenoPripravo(p, u, receptId, planNalogaId);

  // Naloga in izvedba nastaneta skupaj; naloga se zaklene, da je ne more hkrati prevzeti druga naprava.
  return vTransakciji(async (p) => {
    if (planNalogaId && !(await p.zakleniVrstico("plan_naloge", planNalogaId))) throw new NapakaIzvedbe("Naloga v planu ne obstaja.");
    // Količina, vpisana v planu, velja (naprava je ne more spremeniti).
    const n = planNalogaId ? await p.planNalogaPoId(planNalogaId) : null;
    narocilo = n?.receptId === receptId && n.narocilo && preracunaj(recept, n.narocilo).skupajG > 0 ? n.narocilo : narocilo;
    const izracun = preracunaj(recept, narocilo);
    if (izracun.skupajG <= 0) throw new NapakaIzvedbe("Količina mora biti večja od 0.");

    // Izvedba iz plana dela: naloga mora biti odprta ali prevzeta od tebe.
    if (planNalogaId) {
      if (!n || n.receptId !== receptId) throw new NapakaIzvedbe("Naloga v planu ne obstaja.");
      if (n.status === "odprto") {
        if (!(await p.prevzemiNalogo(planNalogaId, u.id))) throw new NapakaIzvedbe("Nalogo je medtem prevzel nekdo drug.");
      } else if (n.prevzelId !== u.id || n.status !== "prevzeto") {
        throw new NapakaIzvedbe(n.status === "koncano" ? "Naloga je že končana." : "To nalogo dela nekdo drug.");
      }
      await zabeleziPrivzetega(p, n);
      await p.posodobiNalogo(planNalogaId, { status: "v_delu" });
    }

    return p.ustvariIzvedbo({
      uporabnikId: u.id,
      receptId,
      receptVerzija: recept.trenutnaVerzija,
      planNalogaId,
      faktor: izracun.faktor,
      narocilo,
      planiranoG: izracun.skupajG,
      zacetek: Date.now(),
    });
  });
}

/**
 * Narejeno brez aplikacije: končana izvedba brez korakov in časov. Gre v zalogo in porabo surovin,
 * v meritve in Rezultate ne. Zamujena naloga se šteje na dan iz plana (sicer bi jo po obhodu šteli dvakrat).
 */
export async function narejenoBrezAplikacije(u: Uporabnik, planNalogaId: string, vnos: unknown) {
  // Naloga, izvedba in zaloga nastanejo skupaj; zaklenjena naloga prepreči drugo hkratno izvedbo.
  const id = await vTransakciji(async (p) => {
    if (!(await p.zakleniVrstico("plan_naloge", planNalogaId))) throw new NapakaIzvedbe("Naloga v planu ne obstaja.");
    const n = await p.planNalogaPoId(planNalogaId);
    if (!n || n.arhivirano || !n.receptId || n.vrsta) throw new NapakaIzvedbe("Naloga v planu ne obstaja.");
    if (n.status !== "odprto" && n.status !== "prevzeto") throw new NapakaIzvedbe("Naloga je že v delu ali končana.");
    if (n.status === "prevzeto" && n.prevzelId !== u.id && u.vloga !== "admin") throw new NapakaIzvedbe("To ni tvoja naloga.");
    const recept = await p.receptPoId(n.receptId);
    if (!recept?.aktiven) throw new NapakaIzvedbe("Recept ne obstaja.");

    const narocilo: Narocilo =
      n.narocilo && preracunaj(recept, n.narocilo).skupajG > 0 ? n.narocilo : { nacin: "sarze", sarze: 1, kosi: {} };
    const izracun = preracunaj(recept, narocilo);
    const vpisan = zahtevajIzplen(izracun.embalaza, vnos);
    const izplenKosi = vpisan.izplenKosi;
    const izplenG = izplenKosi
      ? recept.embalaza.reduce((v, e) => v + (izplenKosi[e.kljuc] ?? 0) * e.vsebinaG, 0)
      : vpisan.izplenG!;
    const cas = n.datum < danes() ? Date.parse(polnocLjubljana(n.datum)) + 12 * 3_600_000 : Date.now();
    const komu = n.prevzelId ?? u.id;

    if (n.status === "odprto" && !(await p.prevzemiNalogo(n.id, komu))) throw new NapakaIzvedbe("Nalogo je medtem prevzel nekdo drug.");
    await zabeleziPrivzetega(p, n);
    await p.posodobiNalogo(n.id, { status: "koncano", koncalId: u.id });
    const id = await p.ustvariIzvedbo({
      uporabnikId: komu,
      receptId: recept.id,
      receptVerzija: recept.trenutnaVerzija,
      planNalogaId: n.id,
      faktor: izracun.faktor,
      narocilo,
      planiranoG: izracun.skupajG,
      zacetek: cas,
    });
    await p.dodajDogodke(id, [
      { id: randomUUID(), zapSt: 1, vrsta: "koncaj", podatki: { izplenKosi, izplenG, komentar: "", brezAplikacije: true }, cas },
    ]);
    await p.shraniIzracunIzvedbe(id, {
      uporabnikId: komu,
      status: "koncano",
      konec: cas,
      izplenKosi,
      izplenG,
      izplenPct: Math.round((izplenG / izracun.skupajG) * 1000) / 10,
      komentar: null,
      koraki: [], // brez korakov = brez časa; po tem jo Rezultati izločijo
      pavze: [],
      odstopanja: [],
    });
    return id;
  });
  await posnemiStrosekVarno(id, u.id); // izven transakcije: napaka pri strošku ne sme razveljaviti zaloge
  return id;
}

/** Odprta izvedba naloge, ki stoji med dvema dnevoma recepta (sicer null). */
async function izvedbaCezNoc(p: Awaited<ReturnType<typeof podatki>>, planNalogaId: string) {
  const i = await p.odprtaIzvedbaNaloge(planNalogaId);
  const recept = i && (await p.receptVerzija(i.receptId, i.receptVerzija));
  if (!i || !recept) return null;
  const stanje = stanjeIzDnevnika(i.zacetek, (await p.dogodkiIzvedbe(i.id)).map(vDogodek));
  return stojiCezNoc(stanje, dneviKorakov(recept.koraki)) ? i : null;
}

/** Naloge večdnevnih receptov, ki čakajo na nadaljevanje: v planu dobijo ▶ za vse prijavljene. */
export async function nalogeZaNadaljevanje(planNalogaIds: readonly string[]): Promise<Set<string>> {
  const p = await podatki();
  const cakajo = await Promise.all(planNalogaIds.map(async (id) => ((await izvedbaCezNoc(p, id)) ? [id] : [])));
  return new Set(cakajo.flat());
}

/** ▶ naslednji dan: izvedbo in nalogo prevzame, kdor pritisne. Čas začne teči šele z »Nadaljuj«. */
export async function nadaljujCezNoc(u: Uporabnik, planNalogaId: string): Promise<string> {
  return vTransakciji(async (p) => {
    if (!(await p.zakleniVrstico("plan_naloge", planNalogaId))) throw new NapakaIzvedbe("Naloga v planu ne obstaja.");
    const i = await izvedbaCezNoc(p, planNalogaId);
    if (!i) throw new NapakaIzvedbe("Recept je medtem nadaljeval nekdo drug.");
    if (i.uporabnikId !== u.id) {
      await p.predajIzvedbo(i.id, u.id);
      await p.posodobiNalogo(planNalogaId, { prevzelId: u.id });
    }
    return i.id;
  });
}

async function mojaIzvedba(u: Uporabnik, izvedbaId: string) {
  const p = await podatki();
  const izvedba = await p.izvedbaPoId(izvedbaId);
  if (!izvedba || izvedba.uporabnikId !== u.id) throw new NapakaIzvedbe("Izvedba ne obstaja.");
  return { p, izvedba };
}

/** Izvedbe uporabnika na čakanju: kdaj poteče timer (za opozorilo in Moje naloge). */
export async function cakajoceIzvedbe(u: Uporabnik) {
  const p = await podatki();
  const odprte = (await p.odprteIzvedbeUporabnika(u.id)).filter((i) => i.status === "na_cakanju");
  const rezultat = [];
  for (const i of odprte) {
    const c = naCakanju(stanjeIzDnevnika(i.zacetek, (await p.dogodkiIzvedbe(i.id)).map(vDogodek)));
    if (!c) continue;
    let razlog = c.razlog ?? "";
    if (razlog.includes("{")) {
      const r = await p.receptVerzija(i.receptId, i.receptVerzija);
      if (r) razlog = razlogCakanja(razlog, r, preracunaj(r, i.narocilo));
    }
    rezultat.push({
      izvedbaId: i.id,
      ime: (await p.receptPoId(i.receptId))?.ime ?? "",
      razlog,
      od: c.zacetek,
      do: c.do ?? c.zacetek,
    });
  }
  return rezultat.sort((a, b) => a.do - b.do);
}

/** Vse, kar zaslon izvedbe potrebuje ob odprtju. */
export async function naloziIzvedbo(u: Uporabnik, izvedbaId: string) {
  const { p, izvedba } = await mojaIzvedba(u, izvedbaId);
  const recept = await p.receptVerzija(izvedba.receptId, izvedba.receptVerzija);
  if (!recept) throw new NapakaIzvedbe("Verzija recepta ne obstaja.");
  const dnevnik = (await p.dogodkiIzvedbe(izvedbaId)).map(vDogodek);
  const odpisi = await p.odpisiIzvedbe(izvedbaId);
  return { izvedba, recept, dnevnik, odpisi, oprema: await p.seznamOpreme(), casStreznika: Date.now() };
}

/** Iz dnevnika izračuna in shrani status, izplen, korake, pavze in odstopanja izvedbe. */
async function shraniStanje(p: Awaited<ReturnType<typeof podatki>>, izvedba: IzvedbaPodatki, dnevnik: Dogodek[]) {
  const s = stanjeIzDnevnika(izvedba.zacetek, dnevnik);

  let izplenG: number | null = null;
  let izplenKosi: Record<string, number> | null = null;
  const recept =
    s.zakljucek || s.odstopanja.length ? await p.receptVerzija(izvedba.receptId, izvedba.receptVerzija) : null;
  if (s.zakljucek) {
    izplenKosi = s.zakljucek.izplenKosi;
    if (izplenKosi && recept?.embalaza.length) {
      izplenG = recept.embalaza.reduce((v, e) => v + (izplenKosi![e.kljuc] ?? 0) * e.vsebinaG, 0);
    } else {
      izplenG = s.zakljucek.izplenG;
    }
  }

  const cakanje = naCakanju(s);
  await p.shraniIzracunIzvedbe(izvedba.id, {
    uporabnikId: izvedba.uporabnikId,
    status: cakanje ? "na_cakanju" : s.status,
    konec: s.konec,
    izplenKosi,
    izplenG,
    izplenPct: izplenG !== null && izvedba.planiranoG > 0 ? Math.round((izplenG / izvedba.planiranoG) * 1000) / 10 : null,
    komentar: s.zakljucek?.komentar || null,
    // Čas, ki ne šteje, se ne shrani (kot »Narejeno«); v dnevniku dogodkov ostane.
    koraki: s.zakljucek?.casNeStej || s.zakljucek?.brezAplikacije ? [] : s.koraki,
    pavze: s.pavze,
    // Besedilo in meje KKT iz verzije recepta, po kateri se dela (evidenca je v slovenščini)
    odstopanja: s.odstopanja.map((o) => {
      const korak = o.korakSt === null ? null : recept?.koraki[o.korakSt];
      const seznam = o.korakSt === null ? recept?.kktPredZacetkom : korak?.kkt;
      return {
        id: o.id,
        korakSt: o.korakSt,
        kkt: seznam?.[o.kktSt] ?? `KKT ${o.kktSt + 1}`,
        vrednost: o.vrednost,
        meja: korak?.kktMeje?.[o.kktSt] ?? null,
        narobe: o.narobe,
        ukrep: o.ukrep,
        cas: o.cas,
      };
    }),
  });
  return { s, cakanje };
}

/** Zapiše nove dogodke in ponovno izračuna izvedbo; dogodki, izračun in stanje naloge uspejo skupaj. */
export async function zapisiDogodke(u: Uporabnik, izvedbaId: string, prejeti: unknown[]) {
  const { izvedba: prva } = await mojaIzvedba(u, izvedbaId);
  const dogodki = prejeti.slice(0, 500).map(preveriDogodek);
  if (dogodki.some((d) => d === null)) throw new NapakaIzvedbe("Neveljaven dogodek.");

  const { stanje, koncano } = await vTransakciji(async (p) => {
    // vrstni red zaklepanja: naloga, nato izvedba
    if (prva.planNalogaId) await p.zakleniVrstico("plan_naloge", prva.planNalogaId);
    await p.zakleniVrstico("izvedbe", izvedbaId);
    const izvedba = (await p.izvedbaPoId(izvedbaId))!;
    if (izvedba.status === "koncano" || izvedba.status === "preklicano") return { stanje: izvedba.status, koncano: false };

    const obstojeci = (await p.dogodkiIzvedbe(izvedbaId)).map(vDogodek);
    const znani = new Set(obstojeci.map((d) => d.id));
    const zdaj = Date.now();
    let zadnjiCas = Math.max(izvedba.zacetek, ...obstojeci.map((d) => d.cas));

    const novi = (dogodki as Dogodek[])
      .filter((d) => !znani.has(d.id))
      .sort((a, b) => a.zapSt - b.zapSt)
      .map((d) => {
        // premor za nazaj se začne ob zadnjem dogodku, ki ga ima strežnik (ne po uri naprave)
        const cas = d.vrsta === "pavza" && d.zaNazaj ? zadnjiCas : Math.max(zadnjiCas, casDogodkaNaStrezniku(d.cas, zdaj, izvedba.zacetek));
        zadnjiCas = cas;
        const { id, zapSt, vrsta, ...ostalo } = { ...d, cas };
        delete (ostalo as { cas?: number }).cas;
        return { id, zapSt, vrsta, podatki: ostalo as Record<string, unknown>, cas };
      });
    // zaključek brez vpisanega izplena strežnik zavrne (skrit ali onemogočen gumb ni zaščita)
    const koncaji = novi.filter((d) => d.vrsta === "koncaj");
    if (koncaji.length) {
      const recept = await p.receptVerzija(izvedba.receptId, izvedba.receptVerzija);
      if (!recept) throw new NapakaIzvedbe("Verzija recepta ne obstaja.");
      const { embalaza } = preracunaj(recept, izvedba.narocilo);
      for (const d of koncaji) zahtevajIzplen(embalaza, d.podatki);
    }
    if (novi.length) await p.dodajDogodke(izvedbaId, novi);

    const { s, cakanje } = await shraniStanje(p, izvedba, (await p.dogodkiIzvedbe(izvedbaId)).map(vDogodek));
    // Naloga v planu sledi izvedbi (v delu / na čakanju / končano / nazaj na prevzeto)
    if (izvedba.planNalogaId) {
      const n = await p.planNalogaPoId(izvedba.planNalogaId);
      if (n && (n.status === "v_delu" || n.status === "na_cakanju")) {
        if (s.status === "koncano") await p.posodobiNalogo(n.id, { status: "koncano", koncalId: u.id });
        // prekinjena naloga gre nazaj v plan kot odprta (brez prevzema), da jo lahko vzame kdorkoli
        else if (s.status === "preklicano") await p.posodobiNalogo(n.id, { status: "odprto", prevzelId: null });
        else {
          const nov = cakanje ? "na_cakanju" : "v_delu";
          if (n.status !== nov) await p.posodobiNalogo(n.id, { status: nov });
        }
      }
    }
    return { stanje: s.status, koncano: s.status === "koncano" };
  });
  if (koncano) await posnemiStrosekVarno(izvedbaId, u.id); // izven transakcije: napaka pri strošku ne razveljavi zaključka
  return { stanje };
}

/** Končana izvedba naloge: izplen lahko popravi, kdor jo je naredil, in admin. */
async function izvedbaZaPopravek(u: Uporabnik, nalogaId: string) {
  const p = await podatki();
  const izvedba = await p.koncanaIzvedbaNaloge(nalogaId);
  if (!izvedba || (izvedba.uporabnikId !== u.id && u.vloga !== "admin")) throw new NapakaIzvedbe("Izvedba ne obstaja.");
  const recept = await p.receptVerzija(izvedba.receptId, izvedba.receptVerzija);
  if (!recept) throw new NapakaIzvedbe("Verzija recepta ne obstaja.");
  return { p, izvedba, recept };
}

/** Za stran ✓ »Narejeno« (prvi vpis izplena): odprta ali tvoja prevzeta naloga z receptom. */
export async function naloziNarejeno(u: Uporabnik, planNalogaId: string) {
  const p = await podatki();
  const n = await p.planNalogaPoId(planNalogaId);
  if (!n || n.arhivirano || !n.receptId || n.vrsta) throw new NapakaIzvedbe("Naloga v planu ne obstaja.");
  if (n.status !== "odprto" && n.status !== "prevzeto") throw new NapakaIzvedbe("Naloga je že v delu ali končana.");
  if (n.status === "prevzeto" && n.prevzelId !== u.id && u.vloga !== "admin") throw new NapakaIzvedbe("To ni tvoja naloga.");
  const recept = await p.receptPoId(n.receptId);
  if (!recept?.aktiven) throw new NapakaIzvedbe("Recept ne obstaja.");
  const narocilo: Narocilo =
    n.narocilo && preracunaj(recept, n.narocilo).skupajG > 0 ? n.narocilo : { nacin: "sarze", sarze: 1, kosi: {} };
  return { recept, narocilo, planiranoG: preracunaj(recept, narocilo).skupajG };
}

/** Za zaslon »Popravi izplen«. */
export async function naloziIzplen(u: Uporabnik, nalogaId: string) {
  const { izvedba, recept } = await izvedbaZaPopravek(u, nalogaId);
  return { izvedba, recept };
}

/**
 * Popravek izplena končane izvedbe: v dnevnik pride nov vnos (stari ostane), izplen in strošek serije
 * se preračunata (nov posnetek stroška, stari ostane). Zaloga in Rezultati ga berejo iz izvedbe.
 */
export async function popraviIzplen(u: Uporabnik, nalogaId: string, vnos: unknown) {
  const izvedbaId = await vTransakciji(async (p) => {
    // vrstni red zaklepanja: naloga, nato izvedba; dva popravka hkrati ne dobita iste zapSt
    await p.zakleniVrstico("plan_naloge", nalogaId);
    const { izvedba, recept } = await izvedbaZaPopravek(u, nalogaId);
    await p.zakleniVrstico("izvedbe", izvedba.id);
    const { izplenKosi, izplenG } = preveriIzplen((vnos ?? {}) as Record<string, unknown>);
    const imaEmbalazo = recept.embalaza.length > 0;
    if (imaEmbalazo ? !izplenKosi : izplenG === null) throw new NapakaIzvedbe("Vpiši izplen.");

    const dnevnik = await p.dogodkiIzvedbe(izvedba.id);
    await p.dodajDogodke(izvedba.id, [
      {
        id: randomUUID(),
        zapSt: Math.max(0, ...dnevnik.map((d) => d.zapSt)) + 1,
        vrsta: "popravi_izplen",
        podatki: {
          izplenKosi: imaEmbalazo ? Object.fromEntries(recept.embalaza.map((e) => [e.kljuc, izplenKosi?.[e.kljuc] ?? 0])) : null,
          izplenG: imaEmbalazo ? null : izplenG,
          kdo: u.id,
        },
        cas: Date.now(),
      },
    ]);
    await shraniStanje(p, izvedba, (await p.dogodkiIzvedbe(izvedba.id)).map(vDogodek));
    return izvedba.id;
  });
  await posnemiStrosekVarno(izvedbaId, u.id); // izven transakcije
}

export interface VnosOdpisa {
  vrsta: VrstaOdpisa;
  id: string | null; // surovina ali recept s seznama
  ime: string; // samo pri »drugo«
  kolicina: number;
  enota: "g" | "kos";
  razlog: string;
  opomba: string;
}

export async function dodajOdpisIzvedbe(u: Uporabnik, izvedbaId: string, v: VnosOdpisa) {
  const { p, izvedba } = await mojaIzvedba(u, izvedbaId);
  const odpis = await dodajOdpisPreverjeno(p, u, izvedba, v);
  // Odpis po zaključku spremeni dejanski strošek: nov posnetek (stari ostane)
  if (izvedba.status === "koncano") await posnemiStrosekVarno(izvedbaId, u.id);
  return odpis;
}

/** Odpis izven recepta (zavihek Odpisi). */
export async function dodajOdpisIzvenRecepta(u: Uporabnik, v: VnosOdpisa) {
  return dodajOdpisPreverjeno(await podatki(), u, null, v);
}

export async function razveljaviOdpis(u: Uporabnik, id: string) {
  if (u.vloga !== "admin") throw new NapakaIzvedbe("To lahko naredi samo admin.");
  const p = await podatki();
  const o = await p.razveljaviOdpis(id, u.id);
  if (!o) throw new NapakaIzvedbe("Odpis ne obstaja več.");
  // strošek končane serije je posnetek: brez preračuna bi odpis v njem ostal
  if (o.izvedbaId && (await p.izvedbaPoId(o.izvedbaId))?.status === "koncano") await posnemiStrosekVarno(o.izvedbaId, u.id);
}

export const RAZLOGI = ["pokvarjeno", "pretecen_rok", "napaka", "test", "degustacija", "drugo"] as const;

/** Ime in povezava po seznamu (shrani se slovensko ime, ne glede na jezik osebe). */
async function izSeznama(p: Awaited<ReturnType<typeof podatki>>, izvedba: IzvedbaPodatki | null, v: VnosOdpisa) {
  if (v.vrsta === "surovina") {
    const s = (await p.seznamSurovin()).find((x) => x.id === v.id);
    if (!s) throw new NapakaIzvedbe("Te surovine ni na seznamu. Osveži stran.");
    if (s.enota !== v.enota) throw new NapakaIzvedbe(`»${s.ime}« se vodi v enoti ${s.enota}.`);
    return { ime: s.ime, surovinaId: s.id };
  }
  if (v.vrsta === "izdelek") {
    const r = (await p.seznamReceptov()).find((x) => x.id === v.id);
    if (!r) throw new NapakaIzvedbe("Tega izdelka ni na seznamu. Osveži stran.");
    // med receptom velja ime verzije, po kateri se dela (z njim se ovrednoti strošek)
    const verzija = izvedba?.receptId === r.id ? await p.receptVerzija(r.id, izvedba.receptVerzija) : null;
    return { ime: verzija?.ime ?? r.ime, surovinaId: null };
  }
  if (v.vrsta !== "drugo") throw new NapakaIzvedbe("Vpiši, kaj odpisuješ.");
  const ime = String(v.ime ?? "").trim().slice(0, 200);
  if (!ime) throw new NapakaIzvedbe("Vpiši, kaj odpisuješ.");
  return { ime, surovinaId: null };
}

async function dodajOdpisPreverjeno(
  p: Awaited<ReturnType<typeof podatki>>,
  u: Uporabnik,
  izvedba: IzvedbaPodatki | null,
  v: VnosOdpisa,
) {
  if (!stevilo(v.kolicina) || v.kolicina <= 0) throw new NapakaIzvedbe("Količina mora biti večja od 0.");
  if (v.enota !== "g" && v.enota !== "kos") throw new NapakaIzvedbe("Neveljavna enota.");
  if (!RAZLOGI.includes(v.razlog as (typeof RAZLOGI)[number])) throw new NapakaIzvedbe("Izberi razlog.");
  if (v.razlog === "drugo" && !String(v.opomba ?? "").trim()) throw new NapakaIzvedbe("Pri »drugo« opiši razlog.");
  const { ime, surovinaId } = await izSeznama(p, izvedba, v);
  return p.dodajOdpis({
    uporabnikId: u.id,
    izvedbaId: izvedba?.id ?? null,
    izdelekAliSurovina: ime,
    vrsta: v.vrsta,
    surovinaId,
    kolicina: Math.round(v.kolicina * 10) / 10,
    enota: v.enota,
    razlog: v.razlog as (typeof RAZLOGI)[number],
    opomba: String(v.opomba ?? "").trim().slice(0, 1000) || null,
  });
}

/** Za trak »V teku« na vsakem zaslonu: odprte izvedbe, ki niso na čakanju (te so v `cakajoceIzvedbe`). */
export async function odprtoDelo(u: Uporabnik) {
  const p = await podatki();
  const delo = [];
  for (const i of await p.odprteIzvedbeUporabnika(u.id)) {
    if (i.status === "na_cakanju") continue;
    delo.push({ izvedbaId: i.id, ime: (await p.receptPoId(i.receptId))?.ime ?? "" });
  }
  return delo;
}

/** Za opozorilo v glavi aplikacije: čakajoče izvedbe + čas strežnika (za uro naprave). */
export async function opozorilaCakanja(u: Uporabnik) {
  return { cakajoce: await cakajoceIzvedbe(u), casStreznika: Date.now() };
}
