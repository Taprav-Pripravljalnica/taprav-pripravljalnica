import { expect, it } from "vitest";
import { danes, danVTednu, dodajDni, imeDneva, konecTedna, veljavenDatum, zacetekTedna } from "./datum";

it("datumi po slovenskem času", () => {
  // 23:30 UTC 9. 12. je v Ljubljani že 10. 12.
  expect(danes(new Date("2026-12-09T23:30:00Z"))).toBe("2026-12-10");
  expect(danes(new Date("2026-12-09T10:00:00Z"))).toBe("2026-12-09");
  expect(danVTednu("2026-12-09")).toBe(3); // sreda
  expect(danVTednu("2026-12-13")).toBe(7); // nedelja
  expect(zacetekTedna("2026-12-09")).toBe("2026-12-07");
  expect(konecTedna("2026-12-09")).toBe("2026-12-13");
  expect(dodajDni("2026-12-31", 1)).toBe("2027-01-01");
  expect(imeDneva("2026-12-09")).toBe("sreda, 9. december");
  expect(veljavenDatum("2026-12-09")).toBe(true);
  expect(veljavenDatum("9.12.2026")).toBe(false);
});

it("meje meseca po slovenskem času", async () => {
  const { obmocjeMeseca, polnocLjubljana, dodajMesece, imeMeseca, taMesec } = await import("./datum");
  expect(polnocLjubljana("2026-12-01")).toBe("2026-11-30T23:00:00.000Z"); // zima +1 h
  expect(polnocLjubljana("2026-07-01")).toBe("2026-06-30T22:00:00.000Z"); // poletje +2 h
  expect(obmocjeMeseca("2026-12")).toEqual({ od: "2026-11-30T23:00:00.000Z", do_: "2026-12-31T23:00:00.000Z" });
  expect(dodajMesece("2026-12", 1)).toBe("2027-01");
  expect(dodajMesece("2026-01", -1)).toBe("2025-12");
  expect(imeMeseca("2026-12")).toBe("december 2026");
  expect(taMesec(new Date("2026-11-30T23:30:00Z"))).toBe("2026-12");
});
