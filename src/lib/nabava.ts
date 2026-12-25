// Mail nabavniku: čista logika (sestava besedila in povezave mailto).

import type { MailNabave } from "./podatki/tipi";
import { besediloNarocila, type VrsticaNarocila } from "./seznam-surovin";

export const PRIVZETI_MAIL: MailNabave = {
  naslov: "",
  zadeva: "Naročilo surovin",
  pozdrav: "Pozdravljeni,\npošiljam naročilo surovin za naslednji teden.",
  podpis: "Lep pozdrav",
};

// Chrome na Windows povezav mailto nad približno 2048 znakov ne odpre.
export const NAJVEC_WINDOWS = 2000;

/** Zadeva (s tednom) in besedilo: pozdrav, seznam, podpis. */
export function mailNabavi(m: MailNabave, vrstice: readonly VrsticaNarocila[], teden: string, brezKolicine: readonly string[] = []) {
  const seznam = besediloNarocila(vrstice, `${m.pozdrav}\n`, brezKolicine);
  return { zadeva: `${m.zadeva} (${teden})`, besedilo: `${seznam}\n\n${m.podpis}`.trim() };
}

export function povezavaMail(naslov: string, zadeva: string, besedilo: string): string {
  const telo = encodeURIComponent(besedilo).replace(/%0A/g, "%0D%0A");
  return `mailto:${encodeURIComponent(naslov).replace(/%40/g, "@")}?subject=${encodeURIComponent(zadeva)}&body=${telo}`;
}
