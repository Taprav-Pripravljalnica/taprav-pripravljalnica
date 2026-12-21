import { describe, expect, it } from "vitest";
import { smePopravitiIzplen } from "./pravice";

describe("smePopravitiIzplen", () => {
  const naloga = { status: "koncano", receptId: "r1", vrsta: null, prevzelId: "ana", koncalId: "ana" };
  const ana = { id: "ana", vloga: "uporabnik" as const };
  const marko = { id: "marko", vloga: "uporabnik" as const };
  const admin = { id: "jaka", vloga: "admin" as const };

  it("sme, kdor je nalogo naredil, in admin", () => {
    expect(smePopravitiIzplen(naloga, ana)).toBe(true);
    expect(smePopravitiIzplen(naloga, admin)).toBe(true);
    expect(smePopravitiIzplen({ ...naloga, prevzelId: null, koncalId: "ana" }, ana)).toBe(true);
  });

  it("ne sme tuj uporabnik, neprijavljen, nekončana naloga, naloga brez recepta, obhod in izdaja", () => {
    expect(smePopravitiIzplen(naloga, marko)).toBe(false);
    expect(smePopravitiIzplen(naloga, null)).toBe(false);
    expect(smePopravitiIzplen({ ...naloga, status: "v_delu" }, ana)).toBe(false);
    expect(smePopravitiIzplen({ ...naloga, receptId: null }, admin)).toBe(false);
    expect(smePopravitiIzplen({ ...naloga, vrsta: "obhod" }, admin)).toBe(false);
  });
});
