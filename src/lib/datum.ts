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
export function imeDneva(datum: string, kratko = false): string {
  return new Intl.DateTimeFormat("sl-SI", {
    weekday: kratko ? "short" : "long",
    day: "numeric",
    month: kratko ? "numeric" : "long",
    timeZone: "UTC",
  }).format(new Date(`${datum}T12:00:00Z`));
}
