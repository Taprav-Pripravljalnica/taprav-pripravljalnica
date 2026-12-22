import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.LOKALNA_BAZA = ":memory:";

const { podatki } = await import("@/lib/podatki");
const iz = await import("./izvedbe-streznik");
const pr = await import("./promet-streznik");
const { danes } = await import("./datum");

let zap = 0;
const dog = (v: Record<string, unknown>) => ({ id: randomUUID(), zapSt: ++zap, cas: Date.now(), ...v });

describe("promet: strošek iz serij", () => {
  it("nova cena vpliva samo na nove serije; izdaja vzame najstarejšo", async () => {
    const p = await podatki();
    const u = await p.seznamUporabnikov();
    const jaka = u.find((x) => x.ime === "Jaka")!;
    const ana = u.find((x) => x.ime === "Ana")!;
    const cene = async (cena: number, veljaOd: string) => {
      for (const s of await p.seznamSurovin()) await p.dodajCenoSurovine({ surovinaId: s.id, cenaNaEnoto: cena, veljaOd, dobavitelj: null, vneselId: jaka.id });
    };
    const r = (await p.receptPoId((await p.seznamReceptov())[0].id))!;
    const serija = async () => {
      const id = await iz.zacniIzvedbo(ana, r.id, { nacin: "sarze", sarze: 1, kosi: { vrecka_kt: 5 } });
      await iz.zapisiDogodke(ana, id, [
        dog({ vrsta: "zacni_delo" }),
        dog({ vrsta: "zakljucek" }),
        dog({ vrsta: "koncaj", izplenKosi: { vrecka_kt: 5, omacnica: 0 }, izplenG: null, komentar: "" }),
      ]);
    };
    const kupec = await p.dodajKupca({ ime: "Testni kupec", opomba: null });
    await p.dodajCenikVnos({ kupecId: kupec.id, receptId: r.id, embalazaKljuc: "vrecka_kt", cenaEur: 1000, veljaOd: "2000-01-01", kajCe: false, vneselId: jaka.id });
    const izdaj = () =>
      p.dodajIzdajo({ kupecId: kupec.id, receptId: r.id, embalazaKljuc: "vrecka_kt", kolicina: 5, datum: danes(), narociloId: null, opomba: null, vneselId: jaka.id });
    const promet = async () => pr.pregledPrometa(jaka, pr.preberiFilterPrometa({}));
    const pocakaj = () => new Promise((res) => setTimeout(res, 5));

    await cene(0.01, "2000-01-01");
    await serija();
    await pocakaj();
    await cene(1, "2000-02-01"); // stokrat dražje
    await serija();
    await pocakaj();
    await izdaj();
    const prva = (await promet()).izdaje[0];
    await pocakaj();
    await izdaj();
    const [a, b] = [(await promet()).izdaje.find((i) => i.id === prva.id)!, (await promet()).izdaje.find((i) => i.id !== prva.id)!];
    expect(a.strosek).toBe(prva.strosek);
    expect(b.strosek!).toBeGreaterThan(a.strosek! * 10);
    expect(a.enotBrezStroska + b.enotBrezStroska).toBe(0);

    // promet vidi samo, kdor ima pravico »vidi_cene«
    const filter = pr.preberiFilterPrometa({});
    await expect(pr.pregledPrometa(ana, filter)).rejects.toThrow(/pravice/);
    const sme = await p.posodobiUporabnika(ana.id, { pravice: ["vidi_cene"] });
    expect((await pr.pregledPrometa(sme, filter)).izdaje).toHaveLength(2);
  });
});
