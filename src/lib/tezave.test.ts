import { describe, expect, it } from "vitest";
import { sl } from "./besedila";
import * as tezave from "./tezave";

const { zabeleziNapako, zadnjeNapake } = tezave;
const opisElementa = (e: Element) => tezave.opisElementa(e, sl.tezave.vrste);

// Majhna lažna drevesa: samo lastnosti, ki jih opisElementa bere (brez brskalnika in nove knjižnice).
interface Lazni { tag: string; atributi?: Record<string, string>; besedilo?: string; otroci?: Lazni[]; [k: string]: unknown }
const ustreza = (el: Element, izbor: string) =>
  izbor.split(",").some((i) => {
    const t = i.trim();
    const role = t.match(/^\[role=(\w+)\]$/);
    return role ? el.getAttribute("role") === role[1] : t === el.tagName.toLowerCase();
  });
function el({ tag, atributi = {}, besedilo = "", otroci = [], ...ostalo }: Lazni, stars: Element | null = null): Element {
  const e = {
    tagName: tag.toUpperCase(), id: atributi.id ?? "", parentElement: stars, children: [] as Element[],
    getAttribute: (a: string) => atributi[a] ?? null,
    closest(izbor: string): Element | null {
      for (let x: Element | null = e; x; x = x.parentElement) if (ustreza(x, izbor)) return x;
      return null;
    },
    querySelector(izbor: string): Element | null {
      for (const o of e.children) {
        const z = ustreza(o, izbor) ? o : o.querySelector(izbor);
        if (z) return z;
      }
      return null;
    },
    get textContent(): string { return besedilo + e.children.map((o) => o.textContent).join(""); },
    ...ostalo,
  } as unknown as Element & { children: Element[] };
  (e.children as unknown as Element[]).push(...otroci.map((o) => el(o, e)));
  return e;
}

describe("opis označenega dela", () => {
  it("gumb: besedilo, aria-label ima prednost, onemogočen, naslov okna", () => {
    expect(opisElementa(el({ tag: "button", besedilo: "Shrani" })).element).toBe("gumb »Shrani«");
    expect(opisElementa(el({ tag: "button", besedilo: "X", atributi: { "aria-label": "Zapri" } })).element).toBe("gumb »Zapri«");
    expect(opisElementa(el({ tag: "button", besedilo: "Pošlji", disabled: true })).element).toBe("gumb »Pošlji« (onemogočen)");
    const okno = el({ tag: "section", otroci: [{ tag: "h1", besedilo: "Nov recept" }, { tag: "button", besedilo: "Shrani" }] });
    expect(opisElementa(okno.children[1]).element).toBe("gumb »Shrani« v »Nov recept«");
  });

  it("ikona v gumbu opiše gumb", () => {
    const g = el({ tag: "button", besedilo: "Končaj", otroci: [{ tag: "svg", otroci: [{ tag: "path" }] }] });
    expect(opisElementa(g.children[0].children[0]).element).toBe("gumb »Končaj«");
  });

  it("vpisana vrednost se nikoli ne prebere", () => {
    for (const tag of ["input", "textarea", "select"]) {
      const vpis = { value: "1234", besedilo: "1234" };
      const samPin = opisElementa(el({ tag, atributi: { placeholder: "PIN" }, ...vpis }));
      expect(samPin.element).toContain("»PIN«");
      const brezImena = opisElementa(el({ tag, ...vpis }));
      const zNapisom = opisElementa(el({ tag, ...vpis, labels: [el({ tag: "label", besedilo: "Količina" })] }));
      expect(zNapisom.element).toContain("»Količina«");
      for (const o of [samPin, brezImena, zNapisom]) expect(JSON.stringify(o)).not.toContain("1234");
    }
  });

  it("besedilo skrajša na 80 znakov in združi presledke", () => {
    expect(opisElementa(el({ tag: "button", besedilo: " Dolg \n\n  napis " })).element).toBe("gumb »Dolg napis«");
    expect(opisElementa(el({ tag: "div", besedilo: "a".repeat(200) })).element).toBe(`del »${"a".repeat(80)}«`);
  });

  it("pot: največ 5 ravni, ustavi se pri id", () => {
    const m = el({ tag: "main", otroci: [{ tag: "section" }, { tag: "section", otroci: [{ tag: "button" }] }] });
    expect(opisElementa(m.children[1].children[0]).pot).toBe("main > section:nth-of-type(2) > button:nth-of-type(1)");
    const zId = el({ tag: "main", otroci: [{ tag: "div", atributi: { id: "meni" }, otroci: [{ tag: "a" }] }] });
    expect(opisElementa(zId.children[0].children[0]).pot).toBe("#meni > a:nth-of-type(1)");
    let globoko: Lazni = { tag: "button" };
    for (let i = 0; i < 8; i++) globoko = { tag: "div", otroci: [globoko] };
    let x = el(globoko);
    while (x.children.length) x = x.children[0];
    expect(opisElementa(x).pot.split(" > ")).toHaveLength(5);
  });
});

describe("zadnje napake", () => {
  it("ostane zadnjih 5, digest je zapisan, nenavadne vrednosti ne vržejo izjeme", () => {
    for (let i = 1; i <= 7; i++) zabeleziNapako(`n${i}`);
    expect(zadnjeNapake()).toEqual(["n3", "n4", "n5", "n6", "n7"]);
    zabeleziNapako(undefined);
    zabeleziNapako("a".repeat(500));
    zabeleziNapako(Object.assign(new Error("Sesuto"), { digest: "abc123" }));
    expect(zadnjeNapake().at(-1)).toMatch(/Sesuto.*abc123/);
    expect(zadnjeNapake().at(-2)).toHaveLength(300);
    // vrne isto besedilo, ki gre v samodejno poročilo o zrušitvi
    expect(zabeleziNapako(new Error("Sesuto"))).toBe(zadnjeNapake().at(-1));
  });
});
