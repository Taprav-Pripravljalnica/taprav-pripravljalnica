import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const s = await import("./izvedbe-streznik");
const o = await import("./obvestila-streznik");

const MIN = 60_000;
let zap = 0;
const dog = (v: Record<string, unknown>) => ({ id: randomUUID(), zapSt: ++zap, cas: Date.now(), ...v });

describe("potisna obvestila ob koncu čakanja", () => {
  it("pošlje po poteku, samo enkrat, in izklopi preklicano napravo", async () => {
    const p = await podatki();
    const ana = (await p.seznamUporabnikov()).find((x) => x.ime === "Ana")!;
    const receptId = (await p.seznamReceptov())[0].id;
    await o.shraniNarocnino(ana, { endpoint: "http://nevarno", p256dh: "k", auth: "a" });
    expect(await p.pushNarocnine()).toEqual([]);
    await o.shraniNarocnino(ana, { endpoint: "https://push.example/ana", p256dh: "k", auth: "a" });

    const id = await s.zacniIzvedbo(ana, receptId, { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } });
    await s.zapisiDogodke(ana, id, [
      dog({ vrsta: "zacni_delo" }),
      dog({ vrsta: "zacni_korak", korakSt: 1, faza: "delo" }),
      dog({ vrsta: "na_cakanje", minut: 10, razlog: "Hlajenje" }),
    ]);

    const poslji = vi.fn(async () => true);
    expect(await o.posljiObvestila(Date.now(), poslji)).toBe(0);
    const pozneje = Date.now() + 11 * MIN;
    expect(await o.posljiObvestila(pozneje, poslji)).toBe(1);
    expect(poslji).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ url: `/izvedba/${id}` }));
    expect(await o.posljiObvestila(pozneje, poslji)).toBe(0);

    await s.zapisiDogodke(ana, id, [dog({ vrsta: "nadaljuj" }), dog({ vrsta: "na_cakanje", minut: 20, razlog: "Spet" })]);
    expect(await o.posljiObvestila(Date.now() + 21 * MIN, async () => false)).toBe(0);
    expect(await p.pushNarocnine()).toEqual([]);
  });
});
