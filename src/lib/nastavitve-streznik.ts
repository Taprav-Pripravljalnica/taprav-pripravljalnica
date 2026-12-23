import "server-only";
import { podatki } from "@/lib/podatki";
import type { MailNabave, Nastavitve, Uporabnik } from "@/lib/podatki/tipi";
import { imaPravico } from "@/lib/pravice";
import { preberiCeno } from "@/lib/cene-streznik";

// Nastavitve za izračun stroškov: ena skupna urna postavka in režijski pribitek v %.
// Vidi jih, kdor sme videti cene; spreminja samo admin.

export class NapakaNastavitev extends Error {}

export async function preberiNastavitve(u: Uporabnik): Promise<Nastavitve | null> {
  return imaPravico(u, "vidi_cene") ? (await podatki()).nastavitve() : null;
}

export async function shraniNastavitve(
  u: Uporabnik,
  vhod: { urnaPostavkaEur: unknown; rezijaPct: unknown; embalazaPavsalEur?: unknown; ciscenjeMin?: unknown; opozoriloRokDni?: unknown; maxUrNaDan?: unknown; mejaSkupineDni?: unknown; delovniDnevi?: unknown; javiTezavo?: unknown; nabava?: unknown },
) {
  if (u.vloga !== "admin") throw new NapakaNastavitev("To lahko naredi samo admin.");
  const urna = preberiCeno(vhod.urnaPostavkaEur);
  const rezija = preberiCeno(vhod.rezijaPct);
  if (urna === null || urna > 1000) throw new NapakaNastavitev("Urna postavka mora biti število od 0 do 1000 €.");
  if (rezija === null || rezija > 500) throw new NapakaNastavitev("Režijski pribitek mora biti število od 0 do 500 %.");
  const pavsal = vhod.embalazaPavsalEur === undefined ? undefined : preberiCeno(vhod.embalazaPavsalEur);
  if (pavsal === null || (pavsal !== undefined && pavsal > 100)) throw new NapakaNastavitev("Pavšal za embalažo mora biti število od 0 do 100 €.");
  const ciscenje = vhod.ciscenjeMin === undefined ? undefined : preberiCeno(vhod.ciscenjeMin);
  if (ciscenje === null || (ciscenje !== undefined && ciscenje > 120)) throw new NapakaNastavitev("Čiščenje mora biti število od 0 do 120 minut.");
  const dni = vhod.opozoriloRokDni === undefined ? undefined : preberiCeno(vhod.opozoriloRokDni);
  if (dni === null || (dni !== undefined && (!Number.isInteger(dni) || dni > 60))) {
    throw new NapakaNastavitev("Dnevi za opozorilo morajo biti celo število od 0 do 60.");
  }
  const ure = vhod.maxUrNaDan === undefined ? undefined : preberiCeno(vhod.maxUrNaDan);
  if (ure === null || (ure !== undefined && !(ure > 0 && ure <= 24))) throw new NapakaNastavitev("Ure na osebo morajo biti število nad 0 in največ 24.");
  const meja = vhod.mejaSkupineDni === undefined ? undefined : preberiCeno(vhod.mejaSkupineDni);
  if (meja === null || (meja !== undefined && (!Number.isInteger(meja) || meja < 1 || meja > 60))) throw new NapakaNastavitev("Meja za skupine mora biti celo število od 1 do 60 dni.");
  let delovni: number[] | undefined;
  if (vhod.delovniDnevi !== undefined) {
    const x = Array.isArray(vhod.delovniDnevi) ? vhod.delovniDnevi : [];
    if (!x.length || !x.every((d) => Number.isInteger(d) && d >= 1 && d <= 7)) throw new NapakaNastavitev("Izberi vsaj en delovni dan.");
    delovni = [...new Set(x as number[])].sort();
  }
  const { javiTezavo } = vhod;
  if (javiTezavo !== undefined && typeof javiTezavo !== "boolean") throw new NapakaNastavitev("Nastavitev gumba »Javi težavo« ni veljavna.");
  const nabava = vhod.nabava === undefined ? undefined : preveriMail(vhod.nabava);
  return (await podatki()).shraniNastavitve({ urnaPostavkaEur: urna, rezijaPct: rezija, embalazaPavsalEur: pavsal, ciscenjeMin: ciscenje, opozoriloRokDni: dni, maxUrNaDan: ure, mejaSkupineDni: meja, delovniDnevi: delovni, javiTezavo, nabava }, u.id);
}

function preveriMail(x: unknown): MailNabave {
  const o = x as Record<string, unknown> | null;
  const nizi = ["naslov", "zadeva", "pozdrav", "podpis"] as const;
  if (!o || typeof o !== "object" || !nizi.every((k) => typeof o[k] === "string")) throw new NapakaNastavitev("Mail nabavi ni veljaven.");
  const m = Object.fromEntries(nizi.map((k) => [k, (o[k] as string).trim()])) as unknown as MailNabave;
  // Prazen naslov = še ni nastavljen; sicer en sam preprost naslov (brez presledkov, vejic, ? in &).
  if (m.naslov && (m.naslov.length > 200 || !/^[^\s@,;?&<>"]+@[^\s@,;?&<>"]+\.[^\s@,;?&<>"]+$/.test(m.naslov))) {
    throw new NapakaNastavitev("Naslov nabave ni veljaven (vpiši en e-poštni naslov).");
  }
  if (!m.zadeva || m.zadeva.length > 200 || /[\r\n]/.test(m.zadeva)) throw new NapakaNastavitev("Zadeva je obvezna, v eni vrstici, do 200 znakov.");
  if (m.pozdrav.length > 1000 || m.podpis.length > 1000) throw new NapakaNastavitev("Pozdrav in podpis sta lahko dolga do 1000 znakov.");
  return m;
}
