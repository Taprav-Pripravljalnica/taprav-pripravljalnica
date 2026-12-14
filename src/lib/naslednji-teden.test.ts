import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const os = await import("./osnutek-streznik");
const zs = await import("./zaloga-streznik");

describe("naslednji teden", () => {
  it("štetje → osnutek nastane sam → potrditev", async () => {
    const p = await podatki();
    const uporabniki = await p.seznamUporabnikov();
    const jaka = uporabniki.find((x) => x.vloga === "admin")!;
    const ana = uporabniki.find((x) => x.ime === "Ana")!;
    const recept = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    await zs.shraniCilj(jaka, `${recept.id}|${recept.embalaza[1].kljuc}`, { cilj: "20", minimum: "5", poraba: "" });

    await expect(os.naslednjiTeden(ana)).rejects.toThrow(/admin/);
    expect(await os.naslednjiTeden(jaka)).toMatchObject({ presteto: null, stanje: "ni" });

    const obhod = await os.zacniStetje(jaka);
    expect(await os.zacniStetje(jaka)).toBe(obhod); // drugi klik ne doda še enega
    await zs.shraniObhod(jaka, obhod, {});

    const po = await os.naslednjiTeden(jaka);
    expect(po).toMatchObject({ stanje: "odprt" });
    expect(po.presteto).not.toBeNull();
    expect(po.stNovih).toBeGreaterThan(0);

    await os.potrdiOsnutek(jaka, po.teden);
    expect(await os.naslednjiTeden(jaka)).toMatchObject({ stanje: "potrjen" });
  });
});
