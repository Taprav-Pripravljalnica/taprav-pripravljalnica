import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const iz = await import("./izvedbe-streznik");
const st = await import("./stroski-izvedb-streznik");

let zap = 0;
const dog = (v: Record<string, unknown>) => ({ id: randomUUID(), zapSt: ++zap, cas: Date.now(), ...v });

describe("posnetek stroška izvedbe", () => {
  it("ob zaključku shrani planirani in dejanski strošek; odpis je ovrednoten; cene se kasneje ne spremenijo", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.ime === "Jaka")!;
    const ana = u.find((x) => x.ime === "Ana")!;

    // cene: vse surovine 0,01 €/g, nalepka 0,05 €/kos; urna postavka 12 €, režija 10 %
    const nalepka = await p.dodajSurovino({ ime: "Nalepka", enota: "kos", kategorija: null, alergeni: [], opomba: null, prevodi: {}, vrsta: "nalepka" });
    for (const su of await p.seznamSurovin()) {
      await p.dodajCenoSurovine({ surovinaId: su.id, cenaNaEnoto: su.id === nalepka.id ? 0.05 : 0.01, veljaOd: "2000-01-01", dobavitelj: null, vneselId: jaka.id });
    }
    await p.shraniNastavitve({ urnaPostavkaEur: 12, rezijaPct: 10 }, jaka.id);
    const r0 = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    const r = await p.shraniRecept(
      { ...r0, embalaza: r0.embalaza.map((e) => (e.kljuc === "vrecka_kt" ? { ...e, material: [{ surovinaId: nalepka.id, kolicina: 1 }] } : e)) },
      jaka.id,
      r0.id,
    );

    const id = await iz.zacniIzvedbo(ana, r.id, { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } });
    await iz.dodajOdpisIzvedbe(ana, id, { vrsta: "surovina", id: (await p.seznamSurovin()).find((x) => x.ime === "Majoneza")!.id, ime: "", kolicina: 120, enota: "g", razlog: "napaka", opomba: "" });
    await iz.dodajOdpisIzvedbe(ana, id, { vrsta: "izdelek", id: r.id, ime: "", kolicina: 100, enota: "g", razlog: "test", opomba: "" });
    await iz.dodajOdpisIzvedbe(ana, id, { vrsta: "drugo", id: null, ime: "Nekaj tretjega", kolicina: 1, enota: "kos", razlog: "napaka", opomba: "" });
    await iz.zapisiDogodke(ana, id, [
      dog({ vrsta: "zacni_delo" }),
      dog({ vrsta: "zakljucek" }),
      dog({ vrsta: "koncaj", izplenKosi: { vrecka_kt: 5, omacnica: 240 }, izplenG: null, komentar: "" }),
    ]);

    const mapa = await st.posnetkiStroskov(jaka, [id]);
    const s = mapa[id];
    expect(s).toBeTruthy();
    // surovine: ~17,22 kg × 0,01 €/g
    expect(s.planiran.surovine).toBeCloseTo(172.2, 0);
    expect(s.planiran.delo).toBeCloseTo(((r.stdCasPripravaMin + r.stdCasDeloMin + 5) / 60) * 12, 3); // standardni čas recepta, čiščenje je pavšal 5 min namesto pospravljanja
    expect(s.dejanski.surovine).toBeCloseTo(s.planiran.surovine, 4);
    expect(s.dejanski.embalaza).toBeCloseTo(5 * 0.05, 4); // 5 vrečk × nalepka
    expect(s.dejanski.delo).toBeLessThan(s.planiran.delo); // test traja sekunde
    // odpis: majoneza 120 g × 0,01 + izdelek 100 g × strošek na g; tretji je neovrednoten
    expect(s.dejanski.odpis).toBeGreaterThan(1.2);
    expect(s.dejanski.neovrednotenOdpis).toEqual(["Nekaj tretjega (1 kos)"]);
    expect(s.dejanski.nepopoln).toBe(true);
    expect(s.dejanski.skupajG).toBe(17000); // dejanski izplen
    expect(s.dejanski.naKg).toBeGreaterThan(0);

    // sprememba cen ne spremeni posnetka
    const majoneza = (await p.seznamSurovin()).find((x) => x.ime === "Majoneza")!;
    await p.dodajCenoSurovine({ surovinaId: majoneza.id, cenaNaEnoto: 1, veljaOd: "2000-02-01", dobavitelj: null, vneselId: jaka.id });
    expect((await st.posnetkiStroskov(jaka, [id]))[id].dejanski.skupaj).toBe(s.dejanski.skupaj);

    // ponoven izračun (admin) doda nov zapis in velja najnovejši
    await expect(st.preracunajStrosek(ana, id)).rejects.toThrow(/admin/);
    await p.shraniNastavitve({ urnaPostavkaEur: 99, rezijaPct: 50, embalazaPavsalEur: 5, ciscenjeMin: 30 }, jaka.id);
    await st.preracunajStrosek(jaka, id);
    const nov = (await st.posnetkiStroskov(jaka, [id]))[id];
    expect(nov.dejanski.surovine).toBeGreaterThan(s.dejanski.surovine * 10); // majoneza zdaj 1 €/g
    expect(nov.izracunano >= s.izracunano).toBe(true);
    expect(nov.planiran.delo).toBe(s.planiran.delo); // urna postavka in čiščenje iz prvega posnetka
    expect(nov.dejanski.embalaza).toBe(s.dejanski.embalaza); // tudi pavšal za embalažo

    // brez pravice cen ne vidi; s pravico vidi
    expect(await st.posnetkiStroskov(ana, [id])).toEqual({});
    const smeAna = await p.posodobiUporabnika(ana.id, { pravice: ["vidi_cene"] });
    expect(Object.keys(await st.posnetkiStroskov(smeAna, [id]))).toEqual([id]);
  });
});

describe("strošek dela s pomočnikom", () => {
  it("prišteje minute pomočnika, omejene na trajanje", async () => {
    const p = await podatki();
    const ana = (await p.seznamUporabnikov()).find((x) => x.ime === "Marko")!;
    const jaka = (await p.seznamUporabnikov()).find((x) => x.ime === "Jaka")!;
    await p.shraniNastavitve({ urnaPostavkaEur: 60, rezijaPct: 0, ciscenjeMin: 5 }, jaka.id);
    const receptId = (await p.seznamReceptov())[0].id;
    const id = await iz.zacniIzvedbo(ana, receptId, { nacin: "sarze", sarze: 1, kosi: {} });
    const z = (await p.izvedbaPoId(id))!.zacetek;
    // 10 minut dela: čas dogodkov v preteklosti strežnik omeji na začetek, zato ura teče naprej
    vi.spyOn(Date, "now").mockReturnValue(z + 10 * 60_000);
    await iz.zapisiDogodke(ana, id, [
      dog({ vrsta: "zacni_delo" }),
      dog({ vrsta: "zakljucek" }),
      dog({ vrsta: "koncaj", izplenKosi: { vrecka_kt: 0, omacnica: 0 }, izplenG: null, komentar: "", pomocniki: [{ id: "a", ime: "Ana", min: null }, { id: "b", ime: "Jaka", min: 500 }] }),
    ]);
    vi.restoreAllMocks();
    // 10 min vodja + 10 min ves čas + 10 min (500 omejeno) + čiščenje 5 min (pavšal, enkrat na nalogo) = 35 min po 60 €/h
    expect((await st.posnetkiStroskov(jaka, [id]))[id].dejanski.delo).toBeCloseTo(35, 1);
  });
});
