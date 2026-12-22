// Datumi v pripravljalnici vedno po slovenskem času (Europe/Ljubljana).

const CAS_PAS = "Europe/Ljubljana";

/** Današnji datum kot YYYY-MM-DD. */
export function danes(zdaj = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: CAS_PAS }).format(zdaj);
}

export function veljavenDatum(d: unknown): d is string {
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`));
}

export function dodajDni(datum: string, dni: number): string {
  const d = new Date(`${datum}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dni);
  return d.toISOString().slice(0, 10);
}

/** 1 = ponedeljek … 7 = nedelja */
export function danVTednu(datum: string): number {
  const d = new Date(`${datum}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

export function zacetekTedna(datum: string): string {
  return dodajDni(datum, 1 - danVTednu(datum));
}

export function konecTedna(datum: string): string {
  return dodajDni(datum, 7 - danVTednu(datum));
}

/** "sreda, 9. december" */
export function imeDneva(datum: string, kratko = false, locale = "sl-SI"): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: kratko ? "short" : "long",
    day: "numeric",
    month: kratko ? "numeric" : "long",
    timeZone: "UTC",
  }).format(new Date(`${datum}T12:00:00Z`));
}

/** Zamik Ljubljane od UTC v ms ob danem trenutku (zima +1 h, poletje +2 h). */
function zamikLjubljane(trenutek: number): number {
  const deli = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: CAS_PAS,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(new Date(trenutek))
      .map((p) => [p.type, p.value]),
  );
  const lokalno = Date.UTC(+deli.year, +deli.month - 1, +deli.day, +deli.hour, +deli.minute, +deli.second);
  return lokalno - Math.floor(trenutek / 1000) * 1000;
}

/** Trenutek, ko je v Ljubljani polnoč na ta dan (ISO, UTC). */
export function polnocLjubljana(datum: string): string {
  const [y, m, d] = datum.split("-").map(Number);
  const ugib = Date.UTC(y, m - 1, d);
  return new Date(ugib - zamikLjubljane(ugib)).toISOString();
}

/** Trenutni mesec kot YYYY-MM. */
export function taMesec(zdaj = new Date()): string {
  return danes(zdaj).slice(0, 7);
}

export function veljavenMesec(m: unknown): m is string {
  return typeof m === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
}

export function dodajMesece(mesec: string, n: number): string {
  const [y, m] = mesec.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/** Meje meseca [od, do) kot ISO časa. */
export function obmocjeMeseca(mesec: string): { od: string; do_: string } {
  return { od: polnocLjubljana(`${mesec}-01`), do_: polnocLjubljana(`${dodajMesece(mesec, 1)}-01`) };
}

/** "december 2026" */
export function imeMeseca(mesec: string, locale = "sl-SI"): string {
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${mesec}-15T12:00:00Z`),
  );
}

/** Čas štetja za prikaz, npr. »čet, 24. 12. ob 10.15« (ura v Ljubljani). */
export function casStetja(cas: number, locale: string): string {
  const d = new Date(cas);
  const o = { timeZone: "Europe/Ljubljana" } as const;
  const dan = d.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "numeric", ...o });
  const ura = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", ...o });
  return `${dan}, ${ura}`;
}
