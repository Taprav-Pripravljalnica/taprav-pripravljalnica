import { describe, expect, it } from "vitest";
import { jePrisoten, zLastnikom, type StanjeUrnika } from "./urnik";
import type { PlanNaloga, Uporabnik } from "./podatki/tipi";

const oseba = (id: string, vloge: string[], aktiven = true) => ({ id, ime: id, aktiven, delovneVloge: vloge }) as Uporabnik;
const naloga = { id: "n", datum: "2026-12-14", status: "odprto", vlogaId: "s", vlogaIme: "Slaščičar" } as PlanNaloga;
// 14. 12. 2026 je ponedeljek
const stanje = (v: Partial<StanjeUrnika> = {}): StanjeUrnika => ({
  uporabniki: [oseba("ana", ["s"])],
  vloge: [{ id: "s", ime: "Slaščičar", aktivna: true }],
  urniki: [],
  odsotnosti: [],
  ...v,
});
const urnik = (dnevi: number[], uporabnikId: string | null = null) => ({
  id: "u", uporabnikId, vlogaId: uporabnikId ? null : "s", dnevi, od: null, do_: null,
});

describe("urnik in lastnik naloge", () => {
  it("brez urnika je prisoten; urnik osebe ima prednost pred urnikom vloge; odsotnost vedno velja", () => {
    expect(jePrisoten("ana", "s", "2026-12-14", stanje())).toBe(true);
    expect(jePrisoten("ana", "s", "2026-12-17", stanje({ urniki: [urnik([1, 2, 3])] }))).toBe(false);
    expect(jePrisoten("ana", "s", "2026-12-17", stanje({ urniki: [urnik([1, 2, 3]), urnik([4], "ana")] }))).toBe(true);
    const dopust = { id: "o", uporabnikId: "ana", od: "2026-12-14", do_: "2026-12-15", vrsta: "dopust" as const };
    expect(jePrisoten("ana", "s", "2026-12-15", stanje({ odsotnosti: [dopust] }))).toBe(false);
    expect(jePrisoten("ana", "s", "2026-12-16", stanje({ odsotnosti: [dopust] }))).toBe(true);
  });

  it("en prisoten → njegova, več → vloga, nihče ali arhivirana vloga → odprta", () => {
    const d = "2026-12-14";
    expect(zLastnikom(naloga, d, stanje())).toMatchObject({ status: "prevzeto", prevzelId: "ana", samodejni: true });
    const dva = stanje({ uporabniki: [oseba("ana", ["s"]), oseba("bor", ["s"]), oseba("cene", ["s"], false)] });
    expect(zLastnikom(naloga, d, dva)).toMatchObject({ status: "odprto", zaVlogo: "Slaščičar", kandidati: ["ana", "bor"] });
    expect(zLastnikom(naloga, d, stanje({ urniki: [urnik([2])] })).status).toBe("odprto");
    expect(zLastnikom(naloga, d, stanje({ vloge: [{ id: "s", ime: "x", aktivna: false }] })).status).toBe("odprto");
    // zamujena naloga: šteje današnji dan (torek), ne dan naloge (ponedeljek)
    expect(zLastnikom(naloga, "2026-12-15", stanje({ urniki: [urnik([1])] })).status).toBe("odprto");
    expect(zLastnikom({ ...naloga, status: "v_delu" }, d, stanje()).samodejni).toBeUndefined();
  });
});
