import { stanjeIzDnevnika, type Dogodek } from "./izvedba";

/** Izvedba je končana ali preklicana in strežnik ima vse dogodke: shranjeno na napravi ni več potrebno. */
export function lahkoPocistim(dnevnik: Dogodek[], poslani: string[]): boolean {
  const { status } = stanjeIzDnevnika(0, dnevnik);
  return (status === "koncano" || status === "preklicano") && dnevnik.every((d) => poslani.includes(d.id));
}

/** Kaj poslati zdaj. Pošiljka, ki jo je strežnik že zavrnil (`zavrnjenPodpis`), se ne ponavlja, dokler ni novega dogodka ali pritiska (`na_silo`). */
export function kajPoslati(dnevnik: Dogodek[], poslani: string[], zavrnjenPodpis: string | null, naSilo = false) {
  const neposlani = dnevnik.filter((d) => !poslani.includes(d.id));
  const podpis = neposlani.map((d) => d.id).join(",");
  if (!neposlani.length || (!naSilo && podpis === zavrnjenPodpis)) return { neposlani: [], podpis };
  return { neposlani, podpis };
}
