import "server-only";
import { podatki } from "@/lib/podatki";
import type { PosnetekStroska, Uporabnik } from "@/lib/podatki/tipi";
import { casiPoFazah, stanjeIzDnevnika, vDogodek } from "@/lib/izvedba";
import { danes } from "@/lib/datum";
import { imaPravico } from "@/lib/pravice";
import { preracunaj } from "@/lib/preracun";
import { standardIzvedbe } from "@/lib/standard";
import { izracunajDejanskiStrosek, izracunajStrosek, type Strosek } from "@/lib/strosek";

// Posnetek stroška izvedbe: planirani in dejanski strošek ob zaključku, po cenah tistega dne.
// Posnetek se ne spreminja, če se cene pozneje spremenijo. Ponoven izračun (npr. ko dodaš
// manjkajočo ceno z datumom izvedbe) doda nov zapis, stari ostanejo.

type Postavke = { urnaPostavkaEur: number; rezijaPct: number; embalazaPavsalEur?: number; ciscenjeMin?: number };

export interface StrosekIzvedbe {
  planiran: Strosek;
  dejanski: Strosek;
  izracunano: string;
}

/** Zgradi in shrani posnetek za končano izvedbo. Vrne ga, ali null, če izvedba ni končana. */
export async function posnemiStrosekIzvedbe(izvedbaId: string, izracunalId: string | null) {
  const p = await podatki();
  const izvedba = await p.izvedbaPoId(izvedbaId);
  if (!izvedba || izvedba.status !== "koncano") return null;
  const recept = await p.receptVerzija(izvedba.receptId, izvedba.receptVerzija);
  if (!recept) return null;

  const stanje = stanjeIzDnevnika(izvedba.zacetek, (await p.dogodkiIzvedbe(izvedbaId)).map(vDogodek));
  const konec = izvedba.konec ?? stanje.konec ?? izvedba.zacetek;
  // Zapisani pomočniki: resnični čas vodje + njihove minute. Starejše izvedbe: »najmanj oseb« iz recepta.
  const pomocniki = stanje.zakljucek?.pomocniki;
  const casi = casiPoFazah(stanje, konec, recept.koraki, !pomocniki);
  // Izmerjeno pospravljanje ne šteje: čiščenje je pavšal (prišteje se spodaj, enkrat na nalogo).
  const trajanjeMin = (casi.skupaj - casi.pospravljanje) / 60_000;
  const merjenoMin = (pomocniki ?? []).reduce((v, x) => v + Math.min(x.min ?? trajanjeMin, trajanjeMin), trajanjeMin);

  // Cene, ki so veljale na dan zaključka (najnovejša z datumom do tega dne)
  const dan = danes(new Date(konec));
  const cene = new Map<string, number>();
  for (const c of await p.ceneSurovin()) {
    if (c.veljaOd <= dan && !cene.has(c.surovinaId)) cene.set(c.surovinaId, c.cenaNaEnoto); // najnovejše najprej
  }
  const imenaSurovin = new Map((await p.seznamSurovin()).map((s) => [s.id, { ime: s.ime, enota: s.enota }]));
  // Urna postavka, režija in pavšala ostanejo iz prvega posnetka (starejši pavšala nimajo): ponoven izračun ne jemlje današnjih.
  const prej = (await p.posnetkiStroskov([izvedbaId]))[izvedbaId]?.strosek as { postavke?: Postavke } | undefined;
  const nastavitve = { ...(await p.nastavitve()), ...(prej?.postavke && { embalazaPavsalEur: 0, ...prej.postavke }) };
  const ciscenjeMin = nastavitve.ciscenjeMin ?? 5;
  const postavke: Postavke = { urnaPostavkaEur: nastavitve.urnaPostavkaEur, rezijaPct: nastavitve.rezijaPct, embalazaPavsalEur: nastavitve.embalazaPavsalEur, ciscenjeMin };
  const pr = preracunaj(recept, izvedba.narocilo);

  const std = standardIzvedbe(recept, izvedba.narocilo, await p.seznamOpreme(), ciscenjeMin);
  const planiran = izracunajStrosek({ recept, preracun: pr, cene, nastavitve, imenaSurovin, delovniMin: std.osebaMin, brezCasa: std.brezCasa });
  // Brez aplikacije ali po pozabljenem »Končaj« ni uporabnega časa: tudi dejanski strošek dela je po standardu.
  const brezAplikacije = !!(stanje.zakljucek?.brezAplikacije || stanje.zakljucek?.casNeStej);
  const delovniMin = brezAplikacije ? std.osebaMin : merjenoMin + ciscenjeMin;
  const dejanski = izracunajDejanskiStrosek({
    recept,
    preracun: pr,
    izplenKosi: izvedba.izplenKosi,
    izplenG: izvedba.izplenG,
    delovniMin,
    odpisi: (await p.odpisiIzvedbe(izvedbaId)).map((o) => ({
      ime: o.izdelekAliSurovina,
      vrsta: o.vrsta,
      surovinaId: o.surovinaId,
      kolicina: o.kolicina,
      enota: o.enota,
    })),
    cene,
    nastavitve,
    imenaSurovin,
  });
  if (brezAplikacije && std.brezCasa) {
    dejanski.manjka.push("standardni čas");
    dejanski.nepopoln = true;
  }
  await p.shraniPosnetekStroska(izvedbaId, { planiran, dejanski, postavke }, izracunalId);
  return { planiran, dejanski };
}

/** Posnetek, ne da bi napaka pri izračunu stroška ogrozila zaključek izvedbe. */
export async function posnemiStrosekVarno(izvedbaId: string, izracunalId: string | null) {
  try {
    await posnemiStrosekIzvedbe(izvedbaId, izracunalId);
  } catch (e) {
    console.error("Posnetek stroška izvedbe ni uspel", izvedbaId, e);
  }
}

/** Posnetki za prikaz; prazno, če oseba ne sme videti cen. */
export async function posnetkiStroskov(u: Uporabnik, izvedbaIds: string[]): Promise<Record<string, StrosekIzvedbe>> {
  if (!imaPravico(u, "vidi_cene")) return {};
  const surovi: Record<string, PosnetekStroska> = await (await podatki()).posnetkiStroskov(izvedbaIds);
  return Object.fromEntries(
    Object.entries(surovi).map(([id, v]) => {
      const s = v.strosek as { planiran: Strosek; dejanski: Strosek };
      return [id, { planiran: s.planiran, dejanski: s.dejanski, izracunano: v.izracunano }];
    }),
  );
}

/** Admin: ponoven izračun (npr. po vnosu manjkajoče cene z datumom izvedbe). */
export async function preracunajStrosek(u: Uporabnik, izvedbaId: string) {
  if (u.vloga !== "admin") throw new Error("To lahko naredi samo admin.");
  const r = await posnemiStrosekIzvedbe(izvedbaId, u.id);
  if (!r) throw new Error("Izvedba ni končana.");
  return r;
}
