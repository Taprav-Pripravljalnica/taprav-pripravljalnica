// Pravila za urejanje receptov: ključi spremenljivk, preverjanje recepta
// in opis razlik med verzijami. Čista logika – uporablja jo strežnik
// (pred shranjevanjem) in urejevalnik (sproti, za opozorila).

import { DRUGI_IZDELKI, SKALIRANJA, SKLADISCA, VRSTE_NALOG, type Faza, type MejaKkt, type ReceptVsebina, type Surovina } from "./podatki/tipi";
import { razpolozljiveSpremenljivke } from "./preracun";

/** "Česen v prahu" -> "cesen_v_prahu" (ime spremenljivke za korake). */
export function kljucIzImena(ime: string, zasedeni: string[] = []): string {
  const osnova =
    ime
      .toLocaleLowerCase("sl")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 30) || "x";
  const zacetni = /^[0-9]/.test(osnova) ? `x_${osnova}` : osnova;
  let kljuc = zacetni;
  for (let i = 2; zasedeni.includes(kljuc); i++) kljuc = `${zacetni}_${i}`;
  return kljuc;
}

/** Ime embalaže, kadar ni vpisano: vsebina enega kosa, npr. »120 g« (enako v vseh jezikih). */
export const samodejnoIme = (vsebinaG: number) => `${String(vsebinaG).replace(".", ",")} g`;

const KLJUC = /^[a-z][a-z0-9_]{0,39}$/;
const FAZE: Faza[] = ["priprava", "delo", "pospravljanje"];
const POGOJ = /^([a-z0-9_]+)\s*(>=|<=|==|!=|>|<)\s*(-?\d+(?:[.,]\d+)?)$/i;

export class NapakaRecepta extends Error {
  constructor(public napake: string[]) {
    super(napake.join(" "));
  }
}

const besedilo = (x: unknown, max = 500) => (typeof x === "string" ? x.trim().slice(0, max) : "");
const stevilo = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : NaN);
const neobvezno = (x: unknown) => {
  const n = stevilo(x);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * Preveri in uredi recept, ki ga pošlje urejevalnik. Vrne očiščeno vsebino
 * ali vrže NapakaRecepta s seznamom vseh napak (v slovenščini).
 * Osnovna šarža = vsota sestavin. Imena sestavin se vzamejo iz šifranta surovin.
 */
export function preveriRecept(vhod: unknown, surovine: Surovina[]): ReceptVsebina {
  const v = (vhod ?? {}) as Record<string, unknown>;
  const napake: string[] = [];
  const poId = new Map(surovine.map((s) => [s.id, s]));

  const ime = besedilo(v.ime, 120);
  if (!ime) napake.push("Vpiši ime recepta.");

  // Sestavine
  const vhodSestavine = Array.isArray(v.sestavine) ? v.sestavine : [];
  if (!vhodSestavine.length) napake.push("Dodaj vsaj eno sestavino.");
  const kljuci = new Set<string>();
  const sestavine = vhodSestavine.map((x, i) => {
    const s = (x ?? {}) as Record<string, unknown>;
    const su = typeof s.surovinaId === "string" ? poId.get(s.surovinaId) : undefined;
    const kljuc = besedilo(s.kljuc, 40);
    // prazna ali 0 je dovoljena (recept je »nepopoln«, strošek to pokaže); negativna ne
    const g = Number.isNaN(stevilo(s.kolicinaG)) ? 0 : stevilo(s.kolicinaG);
    if (!su) napake.push(`Sestavina ${i + 1}: izberi surovino s seznama.`);
    if (!KLJUC.test(kljuc)) napake.push(`Sestavina ${i + 1}: neveljavno ime spremenljivke »${kljuc}«.`);
    else if (kljuci.has(kljuc)) napake.push(`Spremenljivka »${kljuc}« je uporabljena dvakrat.`);
    kljuci.add(kljuc);
    if (g < 0) napake.push(`Sestavina ${su?.ime ?? i + 1}: količina ne sme biti negativna.`);
    const skupina = besedilo(s.skupina, 40) || null;
    const korakKljuc = besedilo(s.korakKljuc, 60);
    const enota = s.enota === "kos" ? ("kos" as const) : undefined;
    return { kljuc, surovinaId: su?.id ?? null, ime: su?.ime ?? "", kolicinaG: Math.round(g * 10) / 10, ...(enota ? { enota } : {}), ...(skupina ? { skupina } : {}), korakKljuc };
  });
  const osnovnaSarzaG = Math.round(sestavine.reduce((a, s) => a + (s.kolicinaG > 0 && s.enota !== "kos" ? s.kolicinaG : 0), 0));

  // Embalaža (vrstni red = vrstni red polnjenja)
  const vhodEmbalaza = Array.isArray(v.embalaza) ? v.embalaza : [];
  const embalaza = vhodEmbalaza.map((x, i) => {
    const e = (x ?? {}) as Record<string, unknown>;
    const kljuc = besedilo(e.kljuc, 40);
    const vsebinaG = stevilo(e.vsebinaG);
    const imeE = besedilo(e.ime, 120) || (vsebinaG > 0 ? samodejnoIme(vsebinaG) : "");
    const kupec = besedilo(e.kupec, 60);
    if (!KLJUC.test(kljuc)) napake.push(`Embalaža ${imeE || i + 1}: neveljavno ime spremenljivke »${kljuc}«.`);
    else if (kljuci.has(kljuc)) napake.push(`Spremenljivka »${kljuc}« je uporabljena dvakrat.`);
    kljuci.add(kljuc);
    if (!(vsebinaG > 0)) napake.push(`Embalaža ${imeE || i + 1}: vsebina mora biti večja od 0 g.`);
    if (!kupec) napake.push(`Embalaža ${imeE || i + 1}: vpiši kupca (npr. Taprav, KT).`);
    const celo = (x: unknown, ime: string) => {
      if (x === null || x === undefined || x === "") return null;
      const n = typeof x === "string" ? Number(x.replace(",", ".")) : x;
      if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 100000) {
        napake.push(`Embalaža ${imeE || i + 1}: ${ime} mora biti celo število.`);
        return null;
      }
      return n;
    };
    const kosov = celo(e.kosov, "kosov v vrečki");
    const vSkatli = celo(e.vSkatli, "kosov v škatli");
    if (kosov && vSkatli && vSkatli % kosov !== 0) {
      napake.push(`Embalaža ${imeE || i + 1}: kosov v škatli (${vSkatli}) mora biti večkratnik kosov v vrečki (${kosov}).`);
    }
    const vhodMaterial = Array.isArray(e.material) ? e.material : [];
    const videne = new Set<string>();
    const material = vhodMaterial.map((m, j) => {
      const mm = (m ?? {}) as Record<string, unknown>;
      const su = typeof mm.surovinaId === "string" ? poId.get(mm.surovinaId) : undefined;
      const kolicina = Math.round(stevilo(mm.kolicina) * 1000) / 1000;
      const oznaka = `Embalaža ${imeE || i + 1}, material ${j + 1}`;
      if (!su) napake.push(`${oznaka}: izberi surovino s seznama.`);
      else if (videne.has(su.id)) napake.push(`${oznaka}: »${su.ime}« je dvakrat – združi v eno vrstico.`);
      else videne.add(su.id);
      if (!(kolicina > 0)) napake.push(`${oznaka}: količina mora biti večja od 0.`);
      return { surovinaId: su?.id ?? "", kolicina };
    });
    return { kljuc, ime: imeE, vsebinaG, kupec, prioriteta: i + 1, nalepka: e.nalepka !== false, material, korakKljuc: besedilo(e.korakKljuc, 60), ...(kosov ? { kosov } : {}), ...(vSkatli ? { vSkatli } : {}) };
  });

  const seznam = (x: unknown, max = 300) =>
    (Array.isArray(x) ? x : []).map((y) => besedilo(y, max)).filter(Boolean);

  const vrstaNaloge = VRSTE_NALOG.find((x) => x === v.vrstaNaloge) ?? null;
  const sarza = (x: unknown) => (x === null || x === undefined || x === "" ? null : stevilo(x));
  const [sarzaMinKg, sarzaMaxKg] = [sarza(v.sarzaMinKg), sarza(v.sarzaMaxKg)];
  if ([sarzaMinKg, sarzaMaxKg].some((x) => x !== null && !(x > 0))) napake.push("Batch v kg mora biti večji od 0.");
  if (sarzaMinKg !== null && sarzaMaxKg !== null && sarzaMinKg > sarzaMaxKg)
    napake.push("Najmanjši batch je večji od največjega.");
  const dan = stevilo(v.najzgodnejeDan);

  const osnova = {
    vrstaNaloge,
    sarzaMinKg,
    sarzaMaxKg,
    najzgodnejeDan: Number.isInteger(dan) && dan >= 1 && dan <= 7 ? dan : null,
    skupina: besedilo(v.skupina, 40) || null,
    stevilka: Number.isInteger(stevilo(v.stevilka)) && stevilo(v.stevilka) > 0 ? stevilo(v.stevilka) : null,
    ime,
    kategorija: besedilo(v.kategorija, 60) || null,
    osnovnaSarzaG,
    izgubePct: Math.min(50, Math.max(0, stevilo(v.izgubePct) || 0)),
    rokUporabeDni: neobvezno(v.rokUporabeDni),
    shranjevanje: besedilo(v.shranjevanje, 120) || null,
    skladisce: SKLADISCA.find((s) => s === v.skladisce) ?? null,
    alergeni: seznam(v.alergeni, 40),
    stdCasPripravaMin: Math.max(0, stevilo(v.stdCasPripravaMin) || 0),
    stdCasDeloMin: Math.max(0, stevilo(v.stdCasDeloMin) || 0),
    stdCasPospravljanjeMin: Math.max(0, stevilo(v.stdCasPospravljanjeMin) || 0),
    aktiven: v.aktiven !== false,
    lastnikVlogaId: besedilo(v.lastnikVlogaId, 60) || null,
    sestavine,
    pripomocki: seznam(v.pripomocki),
    kktPredZacetkom: seznam(v.kktPredZacetkom),
    embalaza,
  };

  // Koraki: spremenljivke in pogoji morajo obstajati
  const dovoljene = new Set(razpolozljiveSpremenljivke({ ...osnova, koraki: [] }));
  const vhodKoraki = Array.isArray(v.koraki) ? v.koraki : [];
  if (!vhodKoraki.length) napake.push("Dodaj vsaj en korak.");
  // Stalni ključi korakov (novi dobijo svojega)
  const kljuciKorakov: string[] = [];
  for (const x of vhodKoraki) {
    let kljuc = besedilo((x as Record<string, unknown> | null)?.kljuc, 60);
    while (!kljuc || kljuc === DRUGI_IZDELKI || kljuciKorakov.includes(kljuc)) kljuc = novKljucKoraka();
    kljuciKorakov.push(kljuc);
  }
  const koraki = vhodKoraki.map((x, i) => {
    const k = (x ?? {}) as Record<string, unknown>;
    const t = besedilo(k.besedilo, 2000);
    const faza = FAZE.includes(k.faza as Faza) ? (k.faza as Faza) : "delo";
    if (!t) napake.push(`Korak ${i + 1}: vpiši besedilo.`);
    for (const m of t.matchAll(/\{([^}]*)\}/g)) {
      if (!dovoljene.has(m[1])) napake.push(`Korak ${i + 1}: neznana spremenljivka {${m[1]}}.`);
    }
    const pogoj = besedilo(k.pogoj, 100) || null;
    if (pogoj) {
      const pm = pogoj.match(POGOJ);
      if (!pm) napake.push(`Korak ${i + 1}: pogoj »${pogoj}« ni razumljiv (primer: st_vrecka_kt > 0).`);
      else if (!dovoljene.has(pm[1])) napake.push(`Korak ${i + 1}: pogoj uporablja neznano spremenljivko »${pm[1]}«.`);
    }
    const videoUrl = besedilo(k.videoUrl, 500) || null;
    if (videoUrl && !/^https?:\/\//i.test(videoUrl)) napake.push(`Korak ${i + 1}: povezava mora začeti s https://`);
    const meje = Array.isArray(k.kktMeje) ? k.kktMeje : [];
    const kkt = (Array.isArray(k.kkt) ? k.kkt : [])
      .map((y, j) => {
        const b = besedilo(y, 300);
        if (!meje[j]) return { b, meja: null };
        const m = meje[j] as Record<string, unknown>;
        const stev = (z: unknown) => (z === null || z === undefined ? null : stevilo(z));
        const meja: MejaKkt = { enota: besedilo(m.enota, 20), min: stev(m.min), max: stev(m.max) };
        const oznaka = `Korak ${i + 1}, KKT ${j + 1}`;
        if (!b) napake.push(`${oznaka}: vpiši besedilo.`);
        if (Number.isNaN(meja.min) || Number.isNaN(meja.max)) napake.push(`${oznaka}: meja mora biti število.`);
        else if (meja.min === null && meja.max === null) napake.push(`${oznaka}: vpiši spodnjo ali zgornjo mejo.`);
        else if (meja.min !== null && meja.max !== null && meja.min > meja.max)
          napake.push(`${oznaka}: spodnja meja je večja od zgornje.`);
        return { b, meja };
      })
      .filter((x) => x.b);
    return {
      faza,
      besedilo: t,
      pogoj,
      timerMin: neobvezno(k.timerMin),
      videoUrl,
      stdCasMin: neobvezno(k.stdCasMin),
      ...stroj(k, i, napake),
      ...modelKoraka(k, i, kljuciKorakov, napake),
      kkt: kkt.map((x) => x.b),
      ...(kkt.some((x) => x.meja) ? { kktMeje: kkt.map((x) => x.meja) } : {}),
    };
  });

  if (napake.length) throw new NapakaRecepta([...new Set(napake)]);
  // Povezava na odstranjen ali neznan korak tiho izpade (sestavina je spet »pred začetkom«).
  const sestavineVKorakih = osnova.sestavine.map(({ korakKljuc, ...s }) => ({
    ...s,
    ...(korakKljuc && kljuciKorakov.includes(korakKljuc) ? { korakKljuc } : {}),
  }));
  const embalazaVKorakih = osnova.embalaza.map(({ korakKljuc, ...e }) => ({
    ...e,
    ...(korakKljuc && kljuciKorakov.includes(korakKljuc) ? { korakKljuc } : {}),
  }));
  return { ...osnova, sestavine: sestavineVKorakih, embalaza: embalazaVKorakih, koraki };
}

/** Stroj pri koraku: brez stroja ni minut, s strojem so obvezne. */
function stroj(k: Record<string, unknown>, i: number, napake: string[]) {
  const opremaId = typeof k.opremaId === "string" && k.opremaId ? k.opremaId.slice(0, 60) : null;
  const opremaMin = opremaId ? Number(k.opremaMin) : null;
  if (opremaMin !== null && !(opremaMin > 0)) napake.push(`Korak ${i + 1}: vpiši, koliko minut je stroj zaseden.`);
  return { opremaId, opremaMin };
}

export const novKljucKoraka = () => `k${Math.random().toString(36).slice(2, 10)}`;

/** Polja koraka za planer (del G2). */
function modelKoraka(k: Record<string, unknown>, i: number, kljuci: string[], napake: string[]) {
  const tip = k.tip === "cakanje" ? ("cakanje" as const) : ("aktivno" as const);
  const skaliranje = SKALIRANJA.find((x) => x === k.skaliranje) ?? "fiksno";
  const opremaKolicina = k.opremaId ? neobvezno(k.opremaKolicina) : null;
  if (skaliranje === "po_turah" && !opremaKolicina)
    napake.push(`Korak ${i + 1}: za »po turah« izberi stroj in vpiši, koliko kapacitete zasede.`);
  const seznam = (x: unknown) => [...new Set((Array.isArray(x) ? x : []).map((y) => besedilo(y, 60)))];
  // Odstranjeni koraki tiho izpadejo; »pred tem« mora kazati na korak, ki je višje na seznamu.
  const predTem = seznam(k.predTem).filter((x) => kljuci.includes(x));
  if (predTem.some((x) => kljuci.indexOf(x) >= i))
    napake.push(`Korak ${i + 1}: »pred tem končano« kaže na korak, ki je za njim – popravi vrstni red.`);
  return {
    kljuc: kljuci[i],
    tip,
    minOseb: tip === "cakanje" ? 0 : Math.max(1, Math.round(neobvezno(k.minOseb) ?? 1)),
    skaliranje,
    opremaKolicina,
    predTem,
    vzporedno: seznam(k.vzporedno).filter((x) => x === DRUGI_IZDELKI || (x !== kljuci[i] && kljuci.includes(x))),
    cakanjeDlje: k.cakanjeDlje === true,
  };
}

/** Kaj se je spremenilo med dvema verzijama (za zgodovino). */
export function razlikeVerzij(stara: ReceptVsebina | null, nova: ReceptVsebina): string[] {
  if (!stara) return ["Nov recept."];
  const r: string[] = [];
  const polja: [string, (x: ReceptVsebina) => unknown][] = [
    ["Ime", (x) => x.ime],
    ["Številka", (x) => x.stevilka],
    ["Kategorija", (x) => x.kategorija],
    ["Izgube %", (x) => x.izgubePct],
    ["Rok uporabe (dni)", (x) => x.rokUporabeDni],
    ["Shranjevanje", (x) => x.shranjevanje],
    ["Alergeni", (x) => x.alergeni.join(", ")],
    ["Standardni čas priprave (min)", (x) => x.stdCasPripravaMin],
    ["Standardni čas dela (min)", (x) => x.stdCasDeloMin],
    ["Standardni čas pospravljanja (min)", (x) => x.stdCasPospravljanjeMin],
    ["Aktiven", (x) => (x.aktiven ? "da" : "ne")],
  ];
  for (const [ime, f] of polja) {
    if (String(f(stara) ?? "") !== String(f(nova) ?? "")) r.push(`${ime}: ${f(stara) ?? "–"} → ${f(nova) ?? "–"}`);
  }
  if ((stara.skladisce ?? null) !== (nova.skladisce ?? null)) r.push("Spremenjeno skladišče.");
  if ((stara.lastnikVlogaId ?? null) !== (nova.lastnikVlogaId ?? null)) r.push("Spremenjena vloga lastnika naloge.");
  const nalogaR = (x: ReceptVsebina) => [x.vrstaNaloge, x.sarzaMinKg, x.sarzaMaxKg, x.najzgodnejeDan, x.skupina].map((y) => y ?? "").join();
  if (nalogaR(stara) !== nalogaR(nova)) r.push("Spremenjene nastavitve naloge (vrsta, batch, dan, skupina).");
  const lbl = (x: ReceptVsebina, kljuc?: string | null) => {
    const i = kljuc ? x.koraki.findIndex((k) => k.kljuc === kljuc) : -1;
    return i >= 0 ? `korak ${i + 1}` : "pred začetkom";
  };
  const stareS = new Map(stara.sestavine.map((s) => [s.kljuc, s]));
  const noveS = new Map(nova.sestavine.map((s) => [s.kljuc, s]));
  for (const [k, s] of noveS) {
    const o = stareS.get(k);
    if (!o) r.push(`Dodana sestavina: ${s.ime} ${s.kolicinaG} ${s.enota ?? "g"}`);
    else if (o.kolicinaG !== s.kolicinaG || (o.enota ?? "g") !== (s.enota ?? "g") || o.ime !== s.ime || (o.skupina ?? null) !== (s.skupina ?? null))
      r.push(`Sestavina ${s.ime}: ${o.kolicinaG} ${o.enota ?? "g"} → ${s.kolicinaG} ${s.enota ?? "g"}`);
    if (o && lbl(stara, o.korakKljuc) !== lbl(nova, s.korakKljuc))
      r.push(`Sestavina ${s.ime}: vzame se pri: ${lbl(stara, o.korakKljuc)} → ${lbl(nova, s.korakKljuc)}`);
  }
  for (const [k, s] of stareS) if (!noveS.has(k)) r.push(`Odstranjena sestavina: ${s.ime}`);

  const seznam = (ime: string, a: string[], b: string[]) => {
    for (const x of b) if (!a.includes(x)) r.push(`${ime} dodano: ${x}`);
    for (const x of a) if (!b.includes(x)) r.push(`${ime} odstranjeno: ${x}`);
  };
  seznam("Pripomočki –", stara.pripomocki, nova.pripomocki);
  seznam("KKT pred začetkom –", stara.kktPredZacetkom, nova.kktPredZacetkom);

  const opisE = (x: ReceptVsebina) => (e: ReceptVsebina["embalaza"][number]) =>
    `${e.ime} ${e.vsebinaG} g (${e.kupec})` +
    (e.korakKljuc && lbl(x, e.korakKljuc) !== "pred začetkom" ? `, pri koraku ${lbl(x, e.korakKljuc).slice(6)}` : "") +
    (e.kosov ? `, ${e.kosov} kosov v vrečki` : "") +
    (e.vSkatli ? `, ${e.vSkatli} kosov v škatli` : "") +
    (e.material?.length ? ` + material: ${e.material.map((m) => `${m.kolicina}× ${m.surovinaId.slice(0, 8)}`).join(", ")}` : "");
  seznam("Embalaža –", stara.embalaza.map(opisE(stara)), nova.embalaza.map(opisE(nova)));

  const opisK = (k: ReceptVsebina["koraki"][number]) =>
    JSON.stringify([
      k.faza, k.besedilo, k.pogoj, k.timerMin, k.videoUrl, k.kkt, k.kktMeje, k.opremaId ?? null, k.opremaMin ?? null,
      k.stdCasMin ?? null, k.tip ?? "aktivno", k.minOseb ?? 1, k.skaliranje ?? "fiksno", k.opremaKolicina ?? null,
      k.predTem ?? [], k.vzporedno ?? [], k.cakanjeDlje ?? false,
    ]);
  const n = Math.max(stara.koraki.length, nova.koraki.length);
  for (let i = 0; i < n; i++) {
    const a = stara.koraki[i];
    const b = nova.koraki[i];
    if (!a) r.push(`Dodan korak ${i + 1}: ${b.besedilo.slice(0, 60)}`);
    else if (!b) r.push(`Odstranjen korak ${i + 1}: ${a.besedilo.slice(0, 60)}`);
    else if (opisK(a) !== opisK(b)) r.push(`Spremenjen korak ${i + 1}`);
  }
  return r.length ? r : ["Brez vsebinskih sprememb."];
}
