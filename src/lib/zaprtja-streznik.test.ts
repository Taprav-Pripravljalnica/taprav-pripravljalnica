import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const zaprtja = await import("./zaprtja-streznik");
const plan = await import("./plan-streznik");
const { danes, danVTednu, dodajDni } = await import("./datum");

describe("vpis zaprtja", () => {
  it("odprte naloge z zaprtih dni prestavi na zadnji delovni dan pred njim; opomba ne premika", async () => {
    const p = await podatki();
    const admin = (await p.seznamUporabnikov()).find((u) => u.vloga === "admin")!;
    // sreda vsaj teden naprej: torek pred njo je delovni dan
    let sreda = dodajDni(danes(), 7);
    while (danVTednu(sreda) !== 3) sreda = dodajDni(sreda, 1);
    const id = await plan.dodaj(admin, { datum: sreda, receptId: null, besedilo: "Čiščenje hladilnika", narocilo: null, opomba: "" });
    const vnos = { od: sreda, do_: sreda, opis: "" };

    expect(await zaprtja.dodajZaprtje(admin, { ...vnos, vrsta: "dogodek" })).toBeNull();
    expect((await p.planNalogaPoId(id))!.datum).toBe(sreda);

    expect(await zaprtja.dodajZaprtje(admin, { ...vnos, vrsta: "zaprto" })).toEqual({ st: 1, na: dodajDni(sreda, -1) });
    expect((await p.planNalogaPoId(id))!.datum).toBe(dodajDni(sreda, -1));
  });
});
