import { describe, expect, it } from "vitest";
import { NAJVEC_WINDOWS, PRIVZETI_MAIL, mailNabavi, povezavaMail } from "./nabava";
import type { VrsticaNarocila } from "./seznam-surovin";

const vrstica = (ime: string, naroci: number): VrsticaNarocila => ({
  kljuc: ime, surovinaId: ime, ime, enota: "g", kolicina: naroci, zaloga: 0, prej: 0, manjka: naroci, pakiranje: null, pakiranj: null, naroci,
});

describe("mail nabavniku", () => {
  it("sestavi zadevo in besedilo; vrstica z naroci 0 se izpusti", () => {
    const m = mailNabavi(PRIVZETI_MAIL, [vrstica("Moka", 2000), vrstica("Sol", 0)], "4. 1.–10. 1.");
    expect(m.zadeva).toBe("Naročilo surovin (4. 1.–10. 1.)");
    expect(m.besedilo).toBe("Pozdravljeni,\npošiljam naročilo surovin za naslednji teden.\n\n- Moka: 2 kg\n\nLep pozdrav");
  });

  it("prazen pozdrav ali podpis ne pusti praznih vrstic na robu", () => {
    const m = mailNabavi({ ...PRIVZETI_MAIL, pozdrav: "", podpis: "" }, [vrstica("Moka", 500)], "t");
    expect(m.besedilo).toBe("- Moka: 500 g");
  });

  it("povezava: šumniki, & in ? ne pokvarijo, @ ostane, prelomi so CRLF", () => {
    const zadeva = "Čaj & šola?";
    const besedilo = "č š ž\n- a&b=c?d";
    const p = povezavaMail("nabava@primer.si", zadeva, besedilo);
    expect(p.startsWith("mailto:nabava@primer.si?subject=")).toBe(true);
    const u = new URL(p);
    expect(u.searchParams.get("subject")).toBe(zadeva);
    expect(u.searchParams.get("body")).toBe("č š ž\r\n- a&b=c?d");
    expect(p).toContain("%0D%0A");
  });

  it("seznam 80 surovin preseže mejo za Windows", () => {
    const v = Array.from({ length: 80 }, (_, i) => vrstica(`Surovina številka ${i}`, 1000 + i));
    const m = mailNabavi(PRIVZETI_MAIL, v, "t");
    expect(povezavaMail("nabava@primer.si", m.zadeva, m.besedilo).length).toBeGreaterThan(NAJVEC_WINDOWS);
  });
});
