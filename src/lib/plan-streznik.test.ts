import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const plan = await import("./plan-streznik");
const izv = await import("./izvedbe-streznik");

type U = NonNullable<Awaited<ReturnType<Awaited<ReturnType<typeof podatki>>["uporabnikPoId"]>>>;
let jaka: U, ana: U, marko: U, receptId: string;
const D = "2026-12-09";

beforeAll(async () => {
  const p = await podatki();
  const u = await p.seznamUporabnikov();
  jaka = u.find((x) => x.ime === "Jaka")!;
  ana = u.find((x) => x.ime === "Ana")!;
  marko = u.find((x) => x.ime === "Marko")!;
  receptId = (await p.seznamReceptov())[0].id;
});

const nova = (v: Partial<{ receptId: string | null; besedilo: string; narocilo: unknown }>) =>
  plan.dodaj(jaka, { datum: D, receptId: v.receptId ?? null, besedilo: v.besedilo ?? "", narocilo: v.narocilo, opomba: "" });

const urnik = await import("./vloge-streznik");

describe("vloge in urnik", () => {
  it("admin vnese vlogo, urnik in odsotnost; prevzem si zapomni privzetega lastnika", async () => {
    const p = await podatki();
    const [vloga] = await p.seznamVlog();
    await expect(urnik.dodajVlogo(ana, "X")).rejects.toThrow(/admin/);
    await expect(urnik.dodajUrnik(jaka, { kdo: `v:${vloga.id}`, dnevi: [], od: "", do_: "" })).rejects.toThrow(/dan/);
    await expect(urnik.dodajOdsotnost(jaka, { uporabnikId: ana.id, od: "2099-01-05", do_: "2099-01-01", vrsta: "dopust" })).rejects.toThrow(/pred/);
    await p.posodobiUporabnika(ana.id, { delovneVloge: [vloga.id] });
    const r = (await p.receptPoId(receptId))!;
    await p.shraniRecept({ ...r, lastnikVlogaId: vloga.id }, null, r.id);
    const datum = "2099-01-05";
    const id = await plan.dodaj(jaka, { datum, receptId, besedilo: "", narocilo: null, opomba: "" });

    const prikaz = async () => (await urnik.zLastniki([(await p.planNalogaPoId(id))!]))[0];
    expect(await prikaz()).toMatchObject({ status: "prevzeto", prevzelId: ana.id, samodejni: true });
    await plan.prevzemi(marko, id);
    expect(await p.planNalogaPoId(id)).toMatchObject({ prevzelId: marko.id, privzetiLastnikId: ana.id });

    await plan.sprosti(marko, id);
    await urnik.dodajOdsotnost(jaka, { uporabnikId: ana.id, od: datum, do_: "", vrsta: "bolniska" });
    expect((await prikaz()).status).toBe("odprto");
    await p.shraniRecept({ ...r, lastnikVlogaId: null }, null, r.id);
  });
});

describe("plan dela – pravila", () => {
  it("samo admin dodaja in odstrani (= arhivira)", async () => {
    await expect(plan.dodaj(ana, { datum: D, receptId, besedilo: "", narocilo: null, opomba: "" })).rejects.toThrow(
      /admin/,
    );
    await expect(nova({})).rejects.toThrow(/recept ali vpiši/);
    await expect(plan.dodaj(jaka, { datum: "jutri", receptId, besedilo: "", narocilo: null, opomba: "" })).rejects.toThrow(
      /datum/,
    );
    const id = await nova({ besedilo: "Čiščenje" });
    await expect(plan.odstrani(ana, id)).rejects.toThrow(/admin/);
    await plan.odstrani(jaka, id);
    expect((await (await podatki()).planNalogaPoId(id))?.arhivirano).toBeTypeOf("number");
    await expect(plan.prevzemi(ana, id)).rejects.toThrow(/ne obstaja/);
  });

  it("prevzem: samo prvi uspe, drugi izve kdo", async () => {
    const id = await nova({ besedilo: "Čiščenje hladilnice" });
    await plan.prevzemi(ana, id);
    await expect(plan.prevzemi(marko, id)).rejects.toThrow(/Ana/);
    await expect(plan.sprosti(marko, id)).rejects.toThrow(/tvoja/);
    await plan.sprosti(ana, id);
    await plan.prevzemi(marko, id);
    await expect(plan.koncaj(ana, id)).rejects.toThrow(/tvoja/);
    await plan.koncaj(marko, id);
    expect(await (await podatki()).planNalogaPoId(id)).toMatchObject({ status: "koncano", koncalIme: "Marko" });
  });

  it("»Končano« na odprti nalogi brez prevzema", async () => {
    const id = await nova({ besedilo: "Pomivanje" });
    await plan.koncaj(ana, id);
    expect(await (await podatki()).planNalogaPoId(id)).toMatchObject({ status: "koncano", koncalIme: "Ana", prevzelId: ana.id });
  });

  it("»Razveljavi« takoj po ✓: nazaj v prejšnje stanje, samo kdor je končal (ali admin), samo kratek čas", async () => {
    const p = await podatki();
    const prosta = await nova({ besedilo: "Brisanje pultov" });
    await plan.koncaj(ana, prosta);
    await expect(plan.vrniKoncano(marko, prosta, "odprto")).rejects.toThrow(/takoj/);
    await plan.vrniKoncano(ana, prosta, "odprto");
    expect(await p.planNalogaPoId(prosta)).toMatchObject({ status: "odprto", prevzelId: null, koncalId: null });

    const moja = await nova({ besedilo: "Pomivanje posode" });
    await plan.prevzemi(ana, moja);
    await plan.koncaj(ana, moja);
    await plan.vrniKoncano(ana, moja, "prevzeto");
    expect(await p.planNalogaPoId(moja)).toMatchObject({ status: "prevzeto", prevzelId: ana.id, koncalId: null });

    await plan.koncaj(ana, moja);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + (plan.RAZVELJAVI_S + 1) * 1000 });
    try {
      await expect(plan.vrniKoncano(ana, moja, "prevzeto")).rejects.toThrow(/takoj/);
      await plan.vrniKoncano(jaka, moja, "prevzeto");
    } finally {
      vi.useRealTimers();
    }
    await expect(plan.vrniKoncano(jaka, moja, "prevzeto")).rejects.toThrow(/ni mogoče/);
    const zReceptom = await nova({ receptId });
    await expect(plan.vrniKoncano(jaka, zReceptom, "odprto")).rejects.toThrow(/ni mogoče/);
  });

  it("admin dodeli in prekliče prevzem", async () => {
    const id = await nova({ besedilo: "Inventura" });
    await expect(plan.dodeli(ana, id, marko.id)).rejects.toThrow(/admin/);
    await plan.dodeli(jaka, id, ana.id);
    expect(await (await podatki()).planNalogaPoId(id)).toMatchObject({ status: "prevzeto", prevzelIme: "Ana" });
    await plan.sprosti(jaka, id);
    expect((await (await podatki()).planNalogaPoId(id))?.status).toBe("odprto");
  });

  it("naloga z receptom: izvedba jo da v delo, konec izvedbe jo konča", async () => {
    const id = await nova({ receptId, narocilo: { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } } });
    const p = await podatki();
    await expect(plan.koncaj(ana, id)).rejects.toThrow();

    const izvedbaId = await izv.zacniIzvedbo(ana, receptId, { nacin: "sarze", sarze: 1, kosi: {} }, id);
    expect(await p.planNalogaPoId(id)).toMatchObject({ status: "v_delu", prevzelIme: "Ana" });
    await expect(izv.zacniIzvedbo(marko, receptId, { nacin: "sarze", sarze: 1, kosi: {} }, id)).rejects.toThrow(
      /nekdo drug/,
    );
    await expect(plan.sprosti(ana, id)).rejects.toThrow(/v delu/);

    let zap = 0;
    const d = (v: Record<string, unknown>) => ({ id: randomUUID(), zapSt: ++zap, cas: Date.now(), ...v });
    await izv.zapisiDogodke(ana, izvedbaId, [
      d({ vrsta: "zacni_delo" }),
      d({ vrsta: "zakljucek" }),
      d({ vrsta: "koncaj", izplenKosi: { omacnica: 300, vrecka_kt: 0 }, izplenG: null, komentar: "" }),
    ]);
    expect(await p.planNalogaPoId(id)).toMatchObject({ status: "koncano", koncalIme: "Ana" });
  });

  it("preklicana izvedba vrne nalogo nazaj v plan kot odprto", async () => {
    const id = await nova({ receptId });
    const izvedbaId = await izv.zacniIzvedbo(marko, receptId, { nacin: "sarze", sarze: 1, kosi: {} }, id);
    await izv.zapisiDogodke(marko, izvedbaId, [{ id: randomUUID(), zapSt: 1, cas: Date.now(), vrsta: "preklici" }]);
    expect(await (await podatki()).planNalogaPoId(id)).toMatchObject({ status: "odprto", prevzelId: null });
  });
});

describe("tedenski plan in fiksne naloge", () => {
  it("fiksne naloge se dodajo samo za današnji in prihodnje dni, enkrat", async () => {
    const p = await podatki();
    await expect(plan.dodajFiksno(ana, { danVTednu: 1, receptId: null, besedilo: "Čiščenje", narocilo: null, opomba: "" })).rejects.toThrow(/admin/);
    await expect(plan.dodajFiksno(jaka, { danVTednu: 9, receptId: null, besedilo: "X", narocilo: null, opomba: "" })).rejects.toThrow(/dan/);
    const pon = await plan.dodajFiksno(jaka, { danVTednu: 1, receptId, besedilo: "", narocilo: { nacin: "sarze", sarze: 1, kosi: {} }, opomba: "" });
    await plan.dodajFiksno(jaka, { danVTednu: 3, receptId: null, besedilo: "Čiščenje hladilnice", narocilo: null, opomba: "" });

    // Teden 14.–20. 12. 2026, »danes« je sreda 16. 12.: ponedeljek je že mimo
    expect(await plan.zagotoviFiksne(jaka, "2026-12-14", "2026-12-20", "2026-12-16")).toBe(1);
    expect(await plan.zagotoviFiksne(jaka, "2026-12-14", "2026-12-20", "2026-12-16")).toBe(0);
    const teden = await p.planNaloge("2026-12-14", "2026-12-20");
    expect(teden.filter((n) => n.fiksnaNalogaId).map((n) => [n.datum, n.besedilo])).toEqual([["2026-12-16", "Čiščenje hladilnice"]]);
    // naslednji teden oba
    expect(await plan.zagotoviFiksne(jaka, "2026-12-21", "2026-12-27", "2026-12-16")).toBe(2);

    await plan.nastaviFiksno(jaka, pon, false);
    expect(await plan.zagotoviFiksne(jaka, "2026-12-28", "2027-01-03", "2026-12-16")).toBe(1);
  });

  it("ogled brez prijave ne zapiše ničesar; prijavljen največ 8 tednov naprej", async () => {
    const p = await podatki();
    expect(await plan.zagotoviFiksne(null, "2027-01-04", "2027-01-10", "2026-12-16")).toBe(0);
    expect(await p.planNaloge("2027-01-04", "2027-01-10")).toEqual([]);
    expect(await plan.zagotoviFiksne(ana, "2027-01-04", "2027-01-10", "2026-12-16")).toBe(1);
    // zadnji dovoljeni teden se začne 8. 2. 2027
    expect(await plan.zagotoviFiksne(ana, "2027-02-08", "2027-02-14", "2026-12-16")).toBe(1);
    expect(await plan.zagotoviFiksne(ana, "2027-02-15", "2027-02-21", "2026-12-16")).toBe(0);
    expect(await plan.zagotoviFiksne(ana, "2028-05-01", "2028-05-07", "2026-12-16")).toBe(0);
  });

  it("ponovni klic za isti teden ne kliče dodajIzFiksne; arhivirana naloga se ne vrne", async () => {
    const p = await podatki();
    const od = "2027-01-11";
    const do_ = "2027-01-17";
    expect(await plan.zagotoviFiksne(jaka, od, do_, "2026-12-16")).toBe(1);
    const dodaj = vi.spyOn(p, "dodajIzFiksne");
    expect(await plan.zagotoviFiksne(jaka, od, do_, "2026-12-16")).toBe(0);
    expect(dodaj).not.toHaveBeenCalled();
    const naloga = (await p.planNaloge(od, do_)).find((n) => n.fiksnaNalogaId)!;
    await p.arhivirajPlanNalogo(naloga.id, jaka.id);
    expect(await plan.zagotoviFiksne(jaka, od, do_, "2026-12-16")).toBe(0);
    expect(dodaj).not.toHaveBeenCalled();
    expect((await p.planNaloge(od, do_)).filter((n) => n.fiksnaNalogaId)).toEqual([]);
    // brez dni (od > zadnji) se ne bere nič
    const dnevi = vi.spyOn(p, "fiksneNaDneh");
    expect(await plan.zagotoviFiksne(jaka, "2026-12-01", "2026-12-10", "2026-12-16")).toBe(0);
    expect(dnevi).not.toHaveBeenCalled();
    dodaj.mockRestore();
    dnevi.mockRestore();
  });

  it("premik nalog: samo admin, naloga v delu ne more na drug dan", async () => {
    const p = await podatki();
    const a = await plan.dodaj(jaka, { datum: "2027-02-01", receptId: null, besedilo: "A", narocilo: null, opomba: "" });
    const b = await plan.dodaj(jaka, { datum: "2027-02-01", receptId, besedilo: "", narocilo: null, opomba: "" });
    await expect(plan.razporedi(ana, [{ datum: "2027-02-02", ids: [a] }])).rejects.toThrow(/admin/);
    await plan.razporedi(jaka, [
      { datum: "2027-02-01", ids: [b] },
      { datum: "2027-02-02", ids: [a] },
    ]);
    expect((await p.planNalogaPoId(a))?.datum).toBe("2027-02-02");
    await izv.zacniIzvedbo(ana, receptId, { nacin: "sarze", sarze: 1, kosi: {} }, b);
    await expect(plan.razporedi(jaka, [{ datum: "2027-02-03", ids: [b] }])).rejects.toThrow(/v delu/);
    await plan.razporedi(jaka, [{ datum: "2027-02-01", ids: [b] }]); // isti dan je v redu
    await expect(plan.razporedi(jaka, [{ datum: "včeraj", ids: [a] }])).rejects.toThrow(/Neveljavna/);
  });
});

describe("več nalog hkrati", () => {
  it("ena aktivna naloga; druga se lahko začne, ko je prva na čakanju; plan sledi", async () => {
    const p = await podatki();
    const sara = (await p.seznamUporabnikov()).find((x) => x.ime === "Sara")!;
    const n = await plan.dodaj(jaka, { datum: "2027-03-01", receptId, besedilo: "", narocilo: null, opomba: "" });
    const prva = await izv.zacniIzvedbo(sara, receptId, { nacin: "sarze", sarze: 1, kosi: {} }, n);
    await expect(izv.zacniIzvedbo(sara, receptId, { nacin: "sarze", sarze: 0.5, kosi: {} })).rejects.toThrow(/Že delaš/);

    let zap = 0;
    const d = (v: Record<string, unknown>) => ({ id: randomUUID(), zapSt: ++zap, cas: Date.now(), ...v });
    await izv.zapisiDogodke(sara, prva, [
      d({ vrsta: "zacni_delo" }),
      d({ vrsta: "zacni_korak", korakSt: 0, faza: "delo" }),
      d({ vrsta: "na_cakanje", minut: 30, razlog: "hlajenje" }),
    ]);
    expect((await p.izvedbaPoId(prva))?.status).toBe("na_cakanju");
    expect((await p.planNalogaPoId(n))?.status).toBe("na_cakanju");
    const cakajo = await izv.cakajoceIzvedbe(sara);
    expect(cakajo).toHaveLength(1);
    expect(cakajo[0]).toMatchObject({ izvedbaId: prva, razlog: "hlajenje", ime: "Smetanova omaka z zelišči" });
    expect(cakajo[0].do - cakajo[0].od).toBe(30 * 60_000);

    const druga = await izv.zacniIzvedbo(sara, receptId, { nacin: "sarze", sarze: 0.5, kosi: {} });
    expect(druga).toBeTruthy();
    await expect(izv.zapisiDogodke(sara, prva, [{ id: randomUUID(), zapSt: 99, cas: Date.now(), vrsta: "na_cakanje", minut: 0, razlog: "" }])).rejects.toThrow(/Neveljaven/);

    await izv.zapisiDogodke(sara, prva, [d({ vrsta: "nadaljuj" })]);
    expect((await p.izvedbaPoId(prva))?.status).toBe("delo");
    expect((await p.planNalogaPoId(n))?.status).toBe("v_delu");
    expect(await izv.cakajoceIzvedbe(sara)).toEqual([]);
  });
});
