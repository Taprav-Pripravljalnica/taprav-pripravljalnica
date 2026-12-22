import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const os = await import("./osnutek-streznik");
const zs = await import("./zaloga-streznik");
const { danes, dodajDni, zacetekTedna } = await import("./datum");

async function pripravi() {
  const p = await podatki();
  const jaka = (await p.seznamUporabnikov()).find((x) => x.vloga === "admin")!;
  const recept = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
  const teden = dodajDni(zacetekTedna(danes()), 7);
  await zs.shraniCilj(jaka, `${recept.id}|${recept.embalaza[1].kljuc}`, { cilj: "20", minimum: "5", poraba: "" });
  const vPlanu = async () => (await p.planNaloge(teden, dodajDni(teden, 6))).filter((n) => !n.vrsta);
  return { p, jaka, recept, teden, vPlanu };
}

describe("osnutek po novem štetju", () => {
  it("novejše štetje označi osnutek kot zastarel; »Sestavi znova« opozorilo odpravi", async () => {
    const { p, jaka } = await pripravi();
    const stetje = async () => {
      const id = await os.zacniStetje(jaka);
      await zs.shraniObhod(jaka, id, {});
    };
    await stetje();
    const prvo = await os.naslednjiTeden(jaka);
    expect(prvo).toMatchObject({ stanje: "odprt", novoStetje: null });
    const pogled1 = await os.pogledOsnutka(jaka, prvo.teden, async (r) => r);
    expect(pogled1).toMatchObject({ obhod: prvo.presteto, novoStetje: null });

    await new Promise((r) => setTimeout(r, 20));
    await stetje();
    const drugo = await os.naslednjiTeden(jaka);
    expect(drugo.presteto).toBeGreaterThan(prvo.presteto!);
    expect(drugo.novoStetje).toBe(drugo.presteto); // osnutek se ne sestavi sam znova
    const pogled2 = await os.pogledOsnutka(jaka, prvo.teden, async (r) => r);
    expect(pogled2).toMatchObject({ obhod: prvo.presteto, novoStetje: drugo.presteto }); // piše štetje, iz katerega je nastal

    await os.sestaviOsnutek(jaka, prvo.teden);
    expect((await os.naslednjiTeden(jaka)).novoStetje).toBeNull();
    expect(await os.pogledOsnutka(jaka, prvo.teden, async (r) => r)).toMatchObject({ obhod: drugo.presteto, novoStetje: null });
    // stetja() so po času
    const casi = (await p.stetja()).map((s) => s.cas);
    expect(casi).toEqual([...casi].sort((a, b) => a - b));
  });
});

describe("potrditev osnutka je vse ali nič", () => {
  it("napaka sredi dodajanja: nič v planu, osnutek odprt, drugi poskus uspe; dvojni klik ne podvoji", async () => {
    const { p, jaka, recept, teden, vPlanu } = await pripravi();
    await os.sestaviOsnutek(jaka, teden);
    for (const d of [1, 2]) await os.urediOsnutek(jaka, teden, { vrsta: "dodaj", receptId: recept.id, datum: dodajDni(teden, d) });
    const stNalog = (await p.osnutek(teden))!.naloge.length;
    expect(stNalog).toBeGreaterThanOrEqual(3);

    const proto = Object.getPrototypeOf(p) as { dodajPlanNalogo: (...a: unknown[]) => Promise<string> };
    const original = proto.dodajPlanNalogo;
    let klici = 0;
    const spy = vi.spyOn(proto, "dodajPlanNalogo").mockImplementation(function (this: unknown, ...a: unknown[]) {
      if (++klici === 2) throw new Error("izpad");
      return original.apply(this, a);
    });
    await expect(os.potrdiOsnutek(jaka, teden)).rejects.toThrow("izpad");
    spy.mockRestore();

    expect(await vPlanu()).toEqual([]);
    expect((await p.osnutek(teden))!.potrjeno).toBeNull();
    expect(await p.potrditveTedna(teden)).toHaveLength(0);

    const rezultati = await Promise.allSettled([os.potrdiOsnutek(jaka, teden), os.potrdiOsnutek(jaka, teden)]);
    expect(rezultati.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await vPlanu()).toHaveLength(stNalog);
    expect(await p.potrditveTedna(teden)).toHaveLength(1);
  });
});
