// Prevod vsebine recepta (Dopolnilo 2). Številke in količine se ne prevajajo;
// kar v prevodu manjka, ostane v slovenščini.

import type { Jezik, PrevodRecepta, ReceptVsebina, Surovina } from "./podatki/tipi";

export type ImenaSurovin = Map<string, Surovina["prevodi"]>;

const ali = (prevod: string | undefined, izvirnik: string) => (prevod && prevod.trim() ? prevod : izvirnik);

/** Recept v izbranem jeziku (imena sestavin iz šifranta surovin). */
export function prevediRecept<T extends ReceptVsebina>(r: T, jezik: Jezik, surovine?: ImenaSurovin): T {
  if (jezik === "sl") return r;
  const p: PrevodRecepta = r.prevodi?.[jezik] ?? {};
  return {
    ...r,
    ime: ali(p.ime, r.ime),
    kategorija: r.kategorija ? ali(p.kategorija, r.kategorija) : r.kategorija,
    shranjevanje: r.shranjevanje ? ali(p.shranjevanje, r.shranjevanje) : r.shranjevanje,
    pripomocki: r.pripomocki.map((x, i) => ali(p.pripomocki?.[i], x)),
    kktPredZacetkom: r.kktPredZacetkom.map((x, i) => ali(p.kktPredZacetkom?.[i], x)),
    embalaza: r.embalaza.map((e, i) => ({ ...e, ime: ali(p.embalaza?.[i], e.ime) })),
    sestavine: r.sestavine.map((s) => ({
      ...s,
      ime: ali(s.surovinaId ? surovine?.get(s.surovinaId)?.[jezik] : undefined, s.ime),
    })),
    koraki: r.koraki.map((k, i) => ({
      ...k,
      besedilo: ali(p.koraki?.[i]?.besedilo, k.besedilo),
      kkt: k.kkt.map((x, j) => ali(p.koraki?.[i]?.kkt?.[j], x)),
    })),
  };
}

const spremenljivke = (t: string) => [...t.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]).sort();

/**
 * Preveri prevod: prevedeni koraki morajo imeti iste spremenljivke kot
 * slovenski (vanje se vstavijo količine). Vrne očiščen prevod ali seznam napak.
 */
export function preveriPrevod(r: ReceptVsebina, vhod: unknown): { prevod: PrevodRecepta; napake: string[] } {
  const v = (vhod ?? {}) as Record<string, unknown>;
  const t = (x: unknown, max = 500) => (typeof x === "string" ? x.trim().slice(0, max) : "");
  const seznam = (x: unknown, n: number, max = 300) =>
    Array.from({ length: n }, (_, i) => t(Array.isArray(x) ? x[i] : undefined, max));
  const napake: string[] = [];

  const vhodKoraki = Array.isArray(v.koraki) ? v.koraki : [];
  const koraki = r.koraki.map((k, i) => {
    const x = (vhodKoraki[i] ?? {}) as Record<string, unknown>;
    const besedilo = t(x.besedilo, 2000);
    if (besedilo && spremenljivke(besedilo).join() !== spremenljivke(k.besedilo).join()) {
      const manjka = spremenljivke(k.besedilo).filter((s) => !spremenljivke(besedilo).includes(s));
      const odvec = spremenljivke(besedilo).filter((s) => !spremenljivke(k.besedilo).includes(s));
      napake.push(
        `Korak ${i + 1}: ` +
          [manjka.length ? `manjka ${manjka.map((s) => `{${s}}`).join(", ")}` : "", odvec.length ? `odveč ${odvec.map((s) => `{${s}}`).join(", ")}` : ""]
            .filter(Boolean)
            .join("; ") +
          ".",
      );
    }
    return { besedilo, kkt: seznam(x.kkt, k.kkt.length) };
  });

  const prevod: PrevodRecepta = {
    ime: t(v.ime, 120),
    kategorija: t(v.kategorija, 60),
    shranjevanje: t(v.shranjevanje, 120),
    pripomocki: seznam(v.pripomocki, r.pripomocki.length, 120),
    kktPredZacetkom: seznam(v.kktPredZacetkom, r.kktPredZacetkom.length),
    embalaza: seznam(v.embalaza, r.embalaza.length, 120),
    koraki,
  };
  return { prevod, napake };
}

// --- Samodejni prevod: slovar »slovensko besedilo -> prevod« -------------------

const stevilke = (t: string) =>
  [...t.replace(/\{[^}]*\}/g, "").matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0].replace(",", ".")).sort();

/** Prevod je varen, če ima iste spremenljivke {…} in iste številke kot slovenščina (1,5 = 1.5). */
export function varenPrevod(sl: string, en: string): boolean {
  return (
    !!en.trim() &&
    spremenljivke(sl).join() === spremenljivke(en).join() &&
    stevilke(sl).join("|") === stevilke(en).join("|")
  );
}

/**
 * Gre čez vsa slovenska besedila recepta (prazna preskoči) in sestavi prevod iz tega,
 * kar vrne f(slovensko, obstoječi prevod, največja dolžina prevoda).
 */
function preslikaj(r: ReceptVsebina, p: PrevodRecepta, f: (sl: string, prev: string, max: number) => string): PrevodRecepta {
  const g = (sl: string | null | undefined, prev: string | undefined, max: number) =>
    sl && sl.trim() ? f(sl, (prev ?? "").trim(), max) : "";
  return {
    ime: g(r.ime, p.ime, 120),
    kategorija: g(r.kategorija, p.kategorija, 60),
    shranjevanje: g(r.shranjevanje, p.shranjevanje, 120),
    pripomocki: r.pripomocki.map((x, i) => g(x, p.pripomocki?.[i], 120)),
    kktPredZacetkom: r.kktPredZacetkom.map((x, i) => g(x, p.kktPredZacetkom?.[i], 300)),
    embalaza: r.embalaza.map((e, i) => g(e.ime, p.embalaza?.[i], 120)),
    koraki: r.koraki.map((k, i) => ({
      besedilo: g(k.besedilo, p.koraki?.[i]?.besedilo, 2000),
      kkt: k.kkt.map((x, j) => g(x, p.koraki?.[i]?.kkt?.[j], 300)),
    })),
  };
}

/** Enolična slovenska besedila recepta, ki nimajo prevoda (imena sestavin so v šifrantu surovin). */
export function manjkajociNizi(r: ReceptVsebina, jezik: Jezik): string[] {
  const nizi = new Set<string>();
  preslikaj(r, r.prevodi?.[jezik] ?? {}, (sl, prev) => {
    if (!prev) nizi.add(sl);
    return prev;
  });
  return [...nizi];
}

/** Zapolni samo prazna polja z varnimi prevodi iz slovarja; obstoječi (tudi ročni) ostanejo. */
export function dopolniPrevod(r: ReceptVsebina, jezik: Jezik, slovar: ReadonlyMap<string, string>): PrevodRecepta {
  return preslikaj(r, r.prevodi?.[jezik] ?? {}, (sl, prev, max) => {
    if (prev) return prev;
    const en = slovar.get(sl)?.trim() ?? "";
    return en.length <= max && varenPrevod(sl, en) ? en : "";
  });
}

/** Prevodi za novo vsebino iz stare po slovenskem besedilu (ne po vrstnem redu); spremenjeno ostane brez prevoda. */
export function prenesiPrevode(stari: ReceptVsebina, novi: ReceptVsebina): NonNullable<ReceptVsebina["prevodi"]> {
  const izhod: NonNullable<ReceptVsebina["prevodi"]> = {};
  for (const [jezik, p] of Object.entries(stari.prevodi ?? {}) as [Jezik, PrevodRecepta][]) {
    const slovar = new Map<string, string>();
    preslikaj(stari, p, (sl, prev) => {
      if (prev && !slovar.has(sl)) slovar.set(sl, prev);
      return prev;
    });
    izhod[jezik] = preslikaj(novi, {}, (sl) => slovar.get(sl) ?? "");
  }
  return izhod;
}
