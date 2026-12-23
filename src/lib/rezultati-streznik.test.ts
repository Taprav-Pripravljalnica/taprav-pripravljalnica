import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const izv = await import("./izvedbe-streznik");
const { preberiFilter, rezultati } = await import("./rezultati-streznik");

it("uporabnik vidi samo svoje rezultate, admin vse; privzeto zadnjih 30 dni", async () => {
  const p = await podatki();
  const u = await p.seznamUporabnikov();
  const jaka = u.find((x) => x.ime === "Jaka")!;
  const ana = u.find((x) => x.ime === "Ana")!;
  const marko = u.find((x) => x.ime === "Marko")!;
  const receptId = (await p.seznamReceptov())[0].id;

  for (const oseba of [ana, marko]) {
    const id = await izv.zacniIzvedbo(oseba, receptId, { nacin: "sarze", sarze: 1, kosi: {} });
    let zap = 0;
    const d = (v: Record<string, unknown>) => ({ id: randomUUID(), zapSt: ++zap, cas: Date.now(), ...v });
    await izv.zapisiDogodke(oseba, id, [
      d({ vrsta: "zacni_delo" }),
      d({ vrsta: "zakljucek" }),
      d({ vrsta: "koncaj", izplenKosi: { omacnica: 300 }, izplenG: null, komentar: "" }),
    ]);
  }

  const f = preberiFilter({});
  expect(f.od < f.do).toBe(true);
  const zaAno = await rezultati(ana, { ...f, oseba: marko.id });
  expect(zaAno.vrstice.map((v) => v.oseba)).toEqual(["Ana"]);
  expect(zaAno.vrstice[0].stdMs).toBe(33 * 60_000); // priprava 5 + delo 28; pospravljanje (7) se ne primerja

  const zaAdmina = await rezultati(jaka, f);
  expect(zaAdmina.vrstice.map((v) => v.oseba).sort()).toEqual(["Ana", "Marko"]);
  expect(zaAdmina.povprecja.find((x) => x.oseba === "Vsi")?.stevilo).toBe(2);
  expect((await rezultati(jaka, { ...f, oseba: marko.id })).vrstice).toHaveLength(1);
  expect((await rezultati(jaka, preberiFilter({ od: "2020-01-01", do: "2020-01-31" }))).vrstice).toHaveLength(0);
  expect(preberiFilter({ od: "2026-12-10", do: "2026-12-01" }).od).toBe("2026-11-02"); // od po do -> privzeto
});
