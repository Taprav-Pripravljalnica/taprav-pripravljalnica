import "server-only";
import { podatki } from "@/lib/podatki";
import type { Nastavitve, Uporabnik } from "@/lib/podatki/tipi";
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
  vhod: { urnaPostavkaEur: unknown; rezijaPct: unknown; opozoriloRokDni?: unknown },
) {
  if (u.vloga !== "admin") throw new NapakaNastavitev("To lahko naredi samo admin.");
  const urna = preberiCeno(vhod.urnaPostavkaEur);
  const rezija = preberiCeno(vhod.rezijaPct);
  if (urna === null || urna > 1000) throw new NapakaNastavitev("Urna postavka mora biti število od 0 do 1000 €.");
  if (rezija === null || rezija > 500) throw new NapakaNastavitev("Režijski pribitek mora biti število od 0 do 500 %.");
  const dni = vhod.opozoriloRokDni === undefined ? undefined : preberiCeno(vhod.opozoriloRokDni);
  if (dni === null || (dni !== undefined && (!Number.isInteger(dni) || dni > 60))) {
    throw new NapakaNastavitev("Dnevi za opozorilo morajo biti celo število od 0 do 60.");
  }
  return (await podatki()).shraniNastavitve({ urnaPostavkaEur: urna, rezijaPct: rezija, opozoriloRokDni: dni }, u.id);
}
