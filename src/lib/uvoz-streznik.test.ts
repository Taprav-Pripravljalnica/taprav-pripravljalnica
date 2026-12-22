import { deflateRawSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import type { Listi } from "./xlsx";

vi.mock("server-only", () => ({}));

const LISTI: Listi = {
  Izdelki: [
    ["Izdelek ID", "Izdelek", "Kategorija", "Osnovni batch", "Enota batcha", "Rok uporabe (dni)", "Oprema", "Pakiranje", "Shranjevanje", "Alergeni"],
    ["ABC", "Testna omaka", "Omake", "2", "kg", "30", "konvektomat (145 °C), metlica", "vrečka", "hladilnica", "gluten (preveri), mleko"],
  ],
  Sestavine: [
    ["Izdelek ID", "Komponenta", "Zap.", "Sestavina", "Količina (1x)", "Enota", "Alergen", "Opomba"],
    ["ABC", "Testo", "1", "Testna moka", "1,5", "kg", "gluten", ""],
    ["ABC", "Testo", "2", "Testna jajca", "10", "kos", "jajca", "cca 500 g"],
    ["ABC", "", "3", "Vrečke za brizganje", "4", "kos", "", ""],
    ["ABC", "", "4", "Testna sol", "", "g", "", ""],
  ],
  Koraki: [
    ["Korak ID", "Izdelek ID", "#", "Korak", "Tip", "Oprema", "Min. oseb", "Pred tem končano", "Lahko vzporedno z", "Čakanje min. (min)", "Čakanje lahko dlje", "KKT"],
    ["ABC-01", "ABC", "1", "OPUŠČENO (združeno v ABC-04).", "AKTIVNO"],
    ["ABC-02", "ABC", "2", "Pakiranje", "AKTIVNO", "", "1", "ABC-01"],
    ["ABC-03", "ABC", "3", "Čiščenje: vse", "AKTIVNO", "", "1", "ABC-02"],
    ["ABC-04", "ABC", "4", "Peka", "ČAKANJE", "konvektomat", "0", "", "drugi izdelki", "20", "da", "pečeno; 65 °C"],
  ],
  Standardi: [["Korak ID", "Mediana (min)"], ["ABC-02", "12,5"], ["ABC-03", "5"], ["ABC-04", "20"]],
  Meritve: [
    ["Meritev ID", "Datum", "Faktor batcha", "Opombe / predlog", "Preveriti"],
    ["ABC-M01", "46330", "0,5", "", ""],
    ["ABC-M02", "", "1", "", "ni za standard"],
  ],
  Meritve_koraki: [
    ["Meritev ID", "Korak ID", "Izdelek ID", "Neto (min)", "Opomba", "Preveriti"],
    ["ABC-M01", "ABC-02", "ABC", "6"],
    ["ABC-M02", "ABC-02", "ABC", "99"],
    ["ABC-M01", "ABC-01", "ABC", "3"],
  ],
};

/** Majhen XLSX v pomnilniku (ZIP z deflate), kot ga izvozi Google. */
function xlsx(datoteke: Record<string, string>): Buffer {
  const deli: Buffer[] = [];
  const imenik: Buffer[] = [];
  let odmik = 0;
  for (const [ime, vsebina] of Object.entries(datoteke)) {
    const n = Buffer.from(ime);
    const d = deflateRawSync(Buffer.from(vsebina));
    const glava = Buffer.alloc(30);
    glava.writeUInt32LE(0x04034b50, 0);
    glava.writeUInt16LE(8, 8);
    glava.writeUInt32LE(d.length, 18);
    glava.writeUInt16LE(n.length, 26);
    const vnos = Buffer.alloc(46);
    vnos.writeUInt32LE(0x02014b50, 0);
    vnos.writeUInt16LE(8, 10);
    vnos.writeUInt32LE(d.length, 20);
    vnos.writeUInt16LE(n.length, 28);
    vnos.writeUInt32LE(odmik, 42);
    deli.push(glava, n, d);
    imenik.push(vnos, n);
    odmik += 30 + n.length + d.length;
  }
  const konec = Buffer.alloc(22);
  konec.writeUInt32LE(0x06054b50, 0);
  konec.writeUInt16LE(Object.keys(datoteke).length, 10);
  konec.writeUInt32LE(odmik, 16);
  return Buffer.concat([...deli, ...imenik, konec]);
}

describe("uvoz iz MERITVE", () => {
  it("bralnik XLSX: skupni nizi, neposredno besedilo, števila in prazne celice", async () => {
    const { preberiXlsx } = await import("./xlsx");
    const b = xlsx({
      "xl/workbook.xml": '<workbook><sheets><sheet name="Meritve" sheetId="1" r:id="rId3"/></sheets></workbook>',
      "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId3" Type="x" Target="worksheets/sheet1.xml"/></Relationships>',
      "xl/sharedStrings.xml": "<sst><si><t>Čas &amp; teža</t></si><si><r><t>del </t></r><r><t>dva</t></r></si></sst>",
      "xl/worksheets/sheet1.xml":
        '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" s="2"/><c r="C1" t="inlineStr"><is><t>x</t></is></c></row>' +
        '<row r="3"><c r="B3" t="s"><v>1</v></c><c r="C3"><v>12.5</v></c></row></sheetData></worksheet>',
    });
    expect(preberiXlsx(b)).toEqual({ Meritve: [["Čas & teža", "", "x"], [], ["", "del dva", "12.5"]] });
    expect(() => preberiXlsx(Buffer.from("to ni zip, samo nekaj besedila"))).toThrow();
  });

  it("pravila: enote, pripomočki, opuščen korak, vrstni red, meritve", async () => {
    const { pripraviUvoz } = await import("./uvoz");
    const { izdelki, meritve, opozorila } = pripraviUvoz(LISTI);
    const i = izdelki[0];
    expect(i.sestavine.map((s) => [s.ime, s.g])).toEqual([["Testna moka", 1500], ["Testna jajca", 500], ["Testna sol", 0]]);
    expect(i.pripomocki).toContain("Vrečke za brizganje – 4 kos");
    expect(i.alergeni).toEqual(["gluten", "mleko"]);
    // ABC-02 čaka na ABC-01, ki je združen v ABC-04, zato pride za njim.
    expect(i.koraki.map((k) => k.kljuc)).toEqual(["ABC-04", "ABC-02", "ABC-03"]);
    expect(i.koraki[1].predTem).toEqual(["ABC-04"]);
    expect(i.koraki[0]).toMatchObject({ tip: "cakanje", stroj: "konvektomat", cakanjeDlje: true, vzporedno: ["drugi"], kkt: ["pečeno", "65 °C"] });
    expect(i.koraki[2].faza).toBe("pospravljanje");
    expect(meritve).toEqual([{ meritevId: "ABC-M01", korakKljuc: "ABC-02", izdelekId: "ABC", minute: 6, faktor: 0.5, datum: "2026-11-04" }]);
    expect(opozorila.join(" ")).toContain("manjka količina – Testna sol");
    expect(() => pripraviUvoz({})).toThrow("Standardi");
  });

  it("povzetek ne zapiše nič; ponovni uvoz ničesar ne podvoji in ne briše", async () => {
    process.env.LOKALNA_BAZA = ":memory:";
    const { podatki } = await import("./podatki");
    const { uvozi } = await import("./uvoz-streznik");
    const { povzetekKoraka } = await import("./meritve");
    const p = await podatki();
    const [admin] = (await p.seznamUporabnikov()).filter((u) => u.vloga === "admin");
    const prej = (await p.seznamReceptov()).length;

    expect((await uvozi(admin, LISTI, false)).novi).toEqual(["Testna omaka"]);
    expect((await p.seznamReceptov()).length).toBe(prej);
    expect((await p.seznamSurovin()).some((s) => s.ime === "Testna moka")).toBe(false);

    const prvi = await uvozi(admin, LISTI, true);
    expect(prvi.noveSurovine).toContain("Testna moka");
    const id = (await p.uvozPovezave())[0].receptId;
    const r = (await p.receptPoId(id))!;
    expect(r.sestavine[0]).toMatchObject({ skupina: "Testo", kolicinaG: 1500 });
    expect(r.stdCasPospravljanjeMin).toBe(5);

    // Admin doda embalažo; ponovni uvoz jo ohrani in ne naredi nove verzije.
    await p.shraniRecept({ ...r, embalaza: [{ kljuc: "v", ime: "Vrečka", vsebinaG: 1000, kupec: "KT", prioriteta: 1, nalepka: true }] }, admin.id, id);
    const drugi = await uvozi(admin, LISTI, true);
    expect([drugi.novi, drugi.posodobljeni, drugi.nespremenjeni, drugi.noveSurovine]).toEqual([[], [], 1, []]);
    expect((await p.receptPoId(id))!.trenutnaVerzija).toBe(2);
    expect((await p.receptPoId(id))!.embalaza).toHaveLength(1);
    expect(await p.uvozeneMeritve(id)).toHaveLength(1);

    const korak = (await p.receptPoId(id))!.koraki[1];
    const m = povzetekKoraka(korak, await p.verzijeRecepta(id), [], await p.seznamOpreme(), await p.uvozeneMeritve(id));
    expect([m.n, m.mediana]).toEqual([1, 12]); // 6 min pri pol šarže
  });

  it("ponovni uvoz ohrani delo iz aplikacije: povezave na korake, besedilo koraka, prevode", async () => {
    process.env.LOKALNA_BAZA = ":memory:";
    const { podatki } = await import("./podatki");
    const { uvozi } = await import("./uvoz-streznik");
    const p = await podatki();
    const [admin] = (await p.seznamUporabnikov()).filter((u) => u.vloga === "admin");
    const kopija = (L: Listi): Listi => JSON.parse(JSON.stringify(L).replaceAll("ABC", "XYZ").replaceAll("Testna omaka", "Druga omaka"));
    const L = kopija(LISTI);
    await uvozi(admin, L, true);
    const id = (await p.uvozPovezave()).find((x) => x.izdelekId === "XYZ")!.receptId;
    const r = (await p.receptPoId(id))!;

    // Admin v aplikaciji: sestavine in embalaža na koraku, popravljeno besedilo, angleški prevod.
    const sl = "Popravljeno pakiranje";
    const noviKoraki = r.koraki.map((k) => (k.kljuc === "XYZ-02" ? { ...k, besedilo: sl } : k));
    await p.shraniRecept(
      {
        ...r,
        koraki: noviKoraki,
        sestavine: r.sestavine.map((s, i) => (i === 0 ? { ...s, korakKljuc: "XYZ-02" } : i === 1 ? { ...s, korakKljuc: "XYZ-03" } : s)),
        embalaza: [
          { kljuc: "v", ime: "Vrečka", vsebinaG: 1000, kupec: "KT", prioriteta: 1, nalepka: true, korakKljuc: "XYZ-02", kosov: 5, vSkatli: 20 },
          { kljuc: "w", ime: "Škatla", vsebinaG: 2000, kupec: "KT", prioriteta: 2, nalepka: false, korakKljuc: "XYZ-03" },
        ],
        prevodi: { en: { koraki: noviKoraki.map((k) => ({ besedilo: k.kljuc === "XYZ-02" ? "Fixed packing" : "", kkt: [] })) } },
      },
      admin.id,
      id,
    );

    const enaka = await uvozi(admin, L, true);
    expect([enaka.posodobljeni, enaka.nespremenjeni]).toEqual([[], 1]);
    expect(enaka.opozorila.join(" ")).toContain("Druga omaka");
    expect(enaka.opozorila.join(" ")).toContain("besedilo koraka");
    const po = (await p.receptPoId(id))!;
    const i2 = po.koraki.findIndex((k) => k.kljuc === "XYZ-02");
    expect(po.koraki[i2].besedilo).toBe(sl);
    expect(po.sestavine.map((s) => s.korakKljuc ?? null)).toEqual(["XYZ-02", "XYZ-03", null]);
    expect(po.embalaza.map((e) => [e.korakKljuc, e.kosov ?? null, e.vSkatli ?? null])).toEqual([["XYZ-02", 5, 20], ["XYZ-03", null, null]]);
    expect(po.prevodi?.en?.koraki?.[i2]?.besedilo).toBe("Fixed packing");

    // Korak je v tabeli izginil: povezava odpade, drugo ostane.
    const manj = kopija(LISTI);
    manj.Koraki = manj.Koraki.filter((v) => v[0] !== "XYZ-03");
    await uvozi(admin, manj, true);
    const brez = (await p.receptPoId(id))!;
    expect(brez.sestavine.map((s) => s.korakKljuc ?? null)).toEqual(["XYZ-02", null, null]);
    expect(brez.embalaza.map((e) => e.korakKljuc ?? null)).toEqual(["XYZ-02", null]);
    expect(brez.embalaza[0].vSkatli).toBe(20);
  });
});
