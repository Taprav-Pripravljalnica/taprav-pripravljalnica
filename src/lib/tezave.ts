// »Javi težavo« v brskalniku: opis označenega dela zaslona in zadnje napake.
// Vpisane vrednosti polj (PIN, količine, cene) se nikoli ne preberejo.

import type { Besedila } from "./besedila";

const INTERAKTIVNO = "button, a, input, select, textarea, label, [role=button]";
const VRSTE: Record<string, "gumb" | "povezava" | "polje" | "izbirnik"> = { button: "gumb", a: "povezava", input: "polje", select: "izbirnik", textarea: "polje", label: "polje" };

const skrajsaj = (x: string | null | undefined) => (x ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
const oznaka = (el: Element) => el.tagName.toLowerCase();

/** Besedilo brez vsebine polj: `textContent` bi pri textarea in select vrnil tudi vpisano oziroma možnosti. */
function besediloBrezPolj(el: Element): string {
  if (!el.querySelector?.("textarea, select, [contenteditable]")) return skrajsaj(el.textContent);
  const kopija = el.cloneNode(true) as Element;
  kopija.querySelectorAll("textarea, select, [contenteditable]").forEach((x) => x.remove());
  return skrajsaj(kopija.textContent);
}

function ime(el: Element): string {
  const aria = skrajsaj(el.getAttribute("aria-label"));
  if (aria) return aria;
  if (!["input", "select", "textarea"].includes(oznaka(el))) return besediloBrezPolj(el);
  const napis = (el as HTMLInputElement).labels?.[0];
  return (napis && besediloBrezPolj(napis)) || skrajsaj(el.getAttribute("placeholder")) || skrajsaj(el.getAttribute("name"));
}

function pot(el: Element): string {
  const deli: string[] = [];
  for (let x: Element | null = el; x && deli.length < 5; x = x.parentElement) {
    if (x.id) {
      deli.unshift(`#${x.id}`);
      break;
    }
    const o = oznaka(x);
    if (o === "body") break;
    const enaki = x.parentElement ? [...x.parentElement.children].filter((y) => y.tagName === x!.tagName) : [];
    deli.unshift(o === "main" || !enaki.length ? o : `${o}:nth-of-type(${enaki.indexOf(x) + 1})`);
  }
  return deli.join(" > ");
}

/** Pritisk na ikono ali napis v gumbu pomeni gumb. */
export const ciljDotika = (zadet: Element): Element => zadet.closest(INTERAKTIVNO) ?? zadet;

/** `t`: besede v jeziku uporabnika, ker opis vidi v oknu. */
export function opisElementa(zadet: Element, t: Besedila["tezave"]["vrste"]): { element: string; pot: string } {
  const el = ciljDotika(zadet);
  const vrsta = t[el.getAttribute("role") === "button" ? "gumb" : (VRSTE[oznaka(el)] ?? "del")];
  const i = ime(el);
  const naslov = skrajsaj(el.closest("[role=dialog], section, article, main")?.querySelector("h1, h2, h3")?.textContent);
  const onemogocen = (el as HTMLButtonElement).disabled ? ` (${t.onemogocen})` : "";
  return { element: `${vrsta}${i && ` »${i}«`}${onemogocen}${naslov && naslov !== i ? ` ${t.v} »${naslov}«` : ""}`, pot: pot(el) };
}

let napake: string[] = [];

/** V pomnilniku strani; pošljejo se skupaj s prijavljeno težavo. Vrne zapisano besedilo (za samodejno poročilo o zrušitvi). */
export function zabeleziNapako(e: unknown): string {
  const digest = e instanceof Error && "digest" in e ? ` [${e.digest}]` : "";
  const opis = `${String(e)}${digest}`.slice(0, 300);
  napake = [...napake, opis].slice(-5);
  return opis;
}

export const zadnjeNapake = (): string[] => napake;
