import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/podatki", async (orig) => ({ ...(await orig<object>()), podatki: vi.fn() }));
process.env.LOKALNA_BAZA = ":memory:";

const { ustvariZeton, preberiZeton, uporabnikIzZetona, varnaPot, SEJA_TRAJANJE_S } = await import("./seja");
const { TESTNI_UPORABNIKI } = await import("@/lib/podatki/testni-podatki");
const { podatki: pridobiPodatke } = await vi.importActual<typeof import("@/lib/podatki")>("@/lib/podatki");

describe("seja", () => {
  it("prebere veljaven žeton", () => {
    expect(preberiZeton(ustvariZeton("abc", "hash"))).toMatchObject({ id: "abc" });
  });

  it("zavrne ponarejen ali potekel žeton", () => {
    const z = ustvariZeton("abc", "hash");
    const [vsebina] = z.split(".");
    const ponarejena = Buffer.from(JSON.stringify({ u: "admin", exp: Date.now() + 1e9 })).toString("base64url");
    expect(preberiZeton(`${ponarejena}.${z.split(".")[1]}`)).toBeNull();
    expect(preberiZeton(`${vsebina}.xxx`)).toBeNull();
    expect(preberiZeton("smeti")).toBeNull();
    expect(preberiZeton(undefined)).toBeNull();
    const zdaj = Date.now();
    expect(preberiZeton(ustvariZeton("abc", "hash", zdaj), zdaj + SEJA_TRAJANJE_S * 1000 + 1)).toBeNull();
  });

  it("dovoli samo povratne poti znotraj aplikacije", () => {
    expect(varnaPot("/recepti")).toBe("/recepti");
    expect(varnaPot("//zlobno.si")).toBe("/");
    expect(varnaPot("/\\zlobno.si")).toBe("/");
    expect(varnaPot("https://zlobno.si")).toBe("/");
    expect(varnaPot(undefined)).toBe("/");
  });

  describe("odtis PIN-a", () => {
    it("po menjavi PIN-a stari žeton ne velja, drugi veljajo", async () => {
      const p = await pridobiPodatke();
      const [jaka, ana] = [TESTNI_UPORABNIKI[0].pin, TESTNI_UPORABNIKI[2].pin].map((x) => x);
      const a = (await p.uporabnikPoPinu(ana))!;
      const j = (await p.uporabnikPoPinu(jaka))!;
      const zeton = async (id: string) => ustvariZeton(id, (await p.uporabnikZaSejo(id))!.pinHash);
      const zA = await zeton(a.id);
      const zJ = await zeton(j.id);
      expect((await uporabnikIzZetona(p, zA))?.id).toBe(a.id);
      await p.nastaviPin(a.id, "7071");
      expect(await uporabnikIzZetona(p, zA)).toBeNull();
      expect((await uporabnikIzZetona(p, await zeton(a.id)))?.id).toBe(a.id);
      expect((await uporabnikIzZetona(p, zJ))?.id).toBe(j.id);
    });

    it("arhivirana oseba, ponarejen odtis in žeton brez odtisa ne veljajo", async () => {
      const p = await pridobiPodatke();
      const v = (await p.uporabnikPoPinu(TESTNI_UPORABNIKI[1].pin))!;
      const { pinHash } = (await p.uporabnikZaSejo(v.id))!;
      expect(await uporabnikIzZetona(p, ustvariZeton(v.id, "drug-hash"))).toBeNull();
      const brez = Buffer.from(JSON.stringify({ u: v.id, exp: Date.now() + 1e9 })).toString("base64url");
      expect(await uporabnikIzZetona(p, `${brez}.${ustvariZeton(v.id, pinHash).split(".")[1]}`)).toBeNull();
      expect((await uporabnikIzZetona(p, ustvariZeton(v.id, pinHash)))?.id).toBe(v.id);
      await p.posodobiUporabnika(v.id, { aktiven: false });
      expect(await uporabnikIzZetona(p, ustvariZeton(v.id, pinHash))).toBeNull();
    });
  });
});
