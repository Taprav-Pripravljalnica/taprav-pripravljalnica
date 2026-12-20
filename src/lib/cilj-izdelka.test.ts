import { describe, expect, it } from "vitest";
import { ciljEmbalaze, izracunajCilj, kolicinaZaDan, type EmbalazaVhod, type VhodCilja } from "./cilj-izdelka";

// četrtek 17. 12. 2026; konec = nedelja 27. 12.; sobota in nedelja nista delovna
const DNEVI = ["2026-12-18", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"];
const emb = (o: Partial<EmbalazaVhod> = {}): EmbalazaVhod => ({ kljuc: "a", stanje: 50, porabaTeden: 70, najvec: 0, vSkatli: null, ...o });
const vhod = (o: Partial<VhodCilja> = {}): VhodCilja => ({
  dan: "2026-12-17", konec: "2026-12-27", dnevi: DNEVI, rokDni: null, rezervaDni: 2, embalaze: [emb()], planirano: [], ...o,
});

describe("ciljEmbalaze", () => {
  const e = { ...emb(), porabaTeden: 70 };
  it("rok minus rezerva, največ 28 dni, brez roka 28", () => {
    expect(ciljEmbalaze(e, null, 2)).toBe(280);
    expect(ciljEmbalaze(e, 40, 2)).toBe(280);
    expect(ciljEmbalaze(e, 10, 2)).toBe(80);
  });
  it("kratek rok: če rok − rezerva < 1, velja rok", () => {
    expect(ciljEmbalaze(e, 3, 2)).toBe(10);
    expect(ciljEmbalaze(e, 2, 2)).toBe(20);
    expect(ciljEmbalaze(e, 1, 2)).toBe(10);
  });
  it("škatle navzgor, a ne čez največ", () => {
    expect(ciljEmbalaze({ ...e, vSkatli: 24 }, null, 2)).toBe(288);
    expect(ciljEmbalaze({ ...e, vSkatli: 24, najvec: 280 }, null, 2)).toBe(280);
    expect(ciljEmbalaze({ ...e, vSkatli: 24, najvec: 300 }, null, 2)).toBe(288);
  });
});

describe("izracunajCilj", () => {
  it("ena izdelava v tednu: okno od jutri do zadnjega dne pred koncem zaloge", () => {
    const r = izracunajCilj(vhod());
    expect(r.izdelave).toEqual([{ od: "2026-12-18", do_: "2026-12-22", nujno: false }]);
    expect(r.zdrziDo.a).toBe("2026-12-22");
    expect(r.cilji.a).toBe(280);
  });

  it("omejen prostor: cilj ne zdrži do konca, nastane druga izdelava", () => {
    const r = izracunajCilj(vhod({ embalaze: [emb({ najvec: 40 })] }));
    expect(r.izdelave).toEqual([
      { od: "2026-12-18", do_: "2026-12-22", nujno: false },
      { od: "2026-12-23", do_: "2026-12-25", nujno: false },
    ]);
  });

  it("zaloga zdrži do konca: brez izdelave in zdrziDo null", () => {
    const r = izracunajCilj(vhod({ embalaze: [emb({ stanje: 200 })] }));
    expect(r.izdelave).toEqual([]);
    expect(r.zdrziDo.a).toBeNull();
  });

  it("že planirano delo odpravi ali prestavi izdelavo", () => {
    expect(izracunajCilj(vhod({ planirano: [{ datum: "2026-12-21", kosi: { a: 100 } }] })).izdelave).toEqual([]);
    expect(izracunajCilj(vhod({ planirano: [{ datum: "2026-12-22", kosi: { a: 10 } }] })).izdelave).toEqual([
      { od: "2026-12-18", do_: "2026-12-23", nujno: false },
    ]);
  });

  it("nujno: zmanjka, preden je delovni dan", () => {
    const r = izracunajCilj(vhod({ embalaze: [emb({ stanje: 5 })], dnevi: DNEVI.slice(1) }));
    expect(r.izdelave).toEqual([{ od: "2026-12-21", do_: "2026-12-21", nujno: true }]);
    expect(r.zdrziDo.a).toBe("2026-12-17");
  });

  it("dve embalaži istega recepta: okno po tisti, ki prej zmanjka, cilj za obe", () => {
    const r = izracunajCilj(vhod({ embalaze: [emb(), emb({ kljuc: "b", stanje: 40, porabaTeden: 140 })] }));
    expect(r.izdelave[0]).toEqual({ od: "2026-12-18", do_: "2026-12-18", nujno: false });
    expect(r.cilji).toEqual({ a: 280, b: 560 });
    expect(kolicinaZaDan(vhod({ embalaze: [emb(), emb({ kljuc: "b", stanje: 40, porabaTeden: 140 })] }), "2026-12-18")).toEqual({ a: 230, b: 520 });
  });

  it("embalaža brez porabe se ne računa", () => {
    const r = izracunajCilj(vhod({ embalaze: [emb({ porabaTeden: null })] }));
    expect(r).toEqual({ cilji: {}, zdrziDo: {}, izdelave: [] });
  });
});

describe("kolicinaZaDan", () => {
  it("cilj minus predvidena zaloga zjutraj, upošteva planirano", () => {
    expect(kolicinaZaDan(vhod(), "2026-12-22")).toEqual({ a: 270 }); // 50 − 4 × 10
    expect(kolicinaZaDan(vhod({ planirano: [{ datum: "2026-12-21", kosi: { a: 100 } }] }), "2026-12-22")).toEqual({ a: 170 });
  });
  it("na škatle, ne čez največ, nikoli pod 0", () => {
    const d = "2026-12-18";
    expect(kolicinaZaDan(vhod({ embalaze: [emb({ stanje: 0, vSkatli: 24 })] }), d)).toEqual({ a: 288 });
    expect(kolicinaZaDan(vhod({ embalaze: [emb({ stanje: 0, vSkatli: 100, najvec: 290 })] }), d)).toEqual({ a: 290 });
    expect(kolicinaZaDan(vhod({ embalaze: [emb({ stanje: 500 })] }), d)).toEqual({ a: 0 });
  });
});
