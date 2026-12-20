"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { useB } from "@/components/jezik";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { enostavno, isci } from "@/lib/iskanje";
import { DRUGI_IZDELKI, SKALIRANJA, SKLADISCA, TIPI_KORAKA, type DelovnaVloga, type Faza, type Oprema, type Recept, type ReceptVsebina, type Skaliranje, type TipKoraka, type Surovina } from "@/lib/podatki/tipi";
import { besediloKoraka, fmt, preracunaj, razpolozljiveSpremenljivke } from "@/lib/preracun";
import { uid, vVsebino, zacetnoStanje, type EmbalazaU, type KorakU, type MaterialU, type MejaU, type SestavinaU, type Stanje, type Vrsta } from "@/lib/recept-obrazec";
import { NapakaRecepta, kljucIzImena, novKljucKoraka, preveriRecept } from "@/lib/recept-urejanje";
import { dodajSurovinoAkcija, shraniReceptAkcija } from "./akcije";

function premakni<T>(a: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= a.length) return a;
  const b = [...a];
  [b[i], b[j]] = [b[j], b[i]];
  return b;
}

// --- Gradniki -----------------------------------------------------------------

const polje = "h-10 min-w-0 rounded-xl border border-gray-300 px-3 text-lg";
const majhenGumb =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-200 active:bg-gray-300 disabled:opacity-30";
const dodajGumb = "flex min-h-10 items-center justify-center gap-2 self-start rounded-xl bg-gray-200 px-4 text-lg font-bold";

/** Izbira surovine z iskanjem (enaka pravila kot povsod); če je ni, jo je mogoče dodati kar tu. */
function IzbiraSurovine({ vrednost, surovine, naIzbiro, dodaj }: { vrednost: string; surovine: Surovina[]; naIzbiro: (id: string) => void; dodaj: (ime: string) => Promise<void> }) {
  const B = useB();
  const [odprto, setOdprto] = useState(false);
  const [iskano, setIskano] = useState("");
  const izbrana = surovine.find((y) => y.id === vrednost);
  const zadetki = isci(surovine, iskano, (y) => `${y.ime} ${y.kategorija ?? ""}`).slice(0, 30);
  const tocno = surovine.some((y) => enostavno(y.ime) === enostavno(iskano.trim()));
  if (!odprto)
    return (
      <button type="button" onClick={() => setOdprto(true)} className={`${polje} text-left md:w-72`}>
        {izbrana ? izbrana.ime : <span className="text-gray-500">{B.urejevalnik.izberiSurovino}</span>}
      </button>
    );
  const zapri = () => {
    setOdprto(false);
    setIskano("");
  };
  return (
    <div className="flex flex-col gap-2 md:w-72">
      <IskalnoPolje vrednost={iskano} naSpremembo={setIskano} besedilo={B.urejevalnik.iskanjeSurovine} />
      <div className="flex max-h-60 flex-col overflow-y-auto rounded-xl border border-gray-300 bg-white">
        {zadetki.map((y) => (
          <button key={y.id} type="button" onClick={() => { naIzbiro(y.id); zapri(); }} className="min-h-14 px-3 text-left text-lg">
            {y.ime}
          </button>
        ))}
        {iskano.trim() && !tocno && (
          <button type="button" onClick={async () => { await dodaj(iskano.trim()); zapri(); }} className="flex min-h-14 items-center gap-2 px-3 text-left text-lg font-bold">
            <Plus size={22} /> {B.urejevalnik.dodajNovoSurovino(iskano.trim())}
          </button>
        )}
      </div>
      <button type="button" onClick={zapri} className={dodajGumb}>{B.urejevalnik.prekliciIzbiro}</button>
    </div>
  );
}

function Polje({ oznaka, children, siroko }: { oznaka: string; children: React.ReactNode; siroko?: boolean }) {
  return (
    <label className={`flex flex-col gap-1 ${siroko ? "md:col-span-2" : ""}`}>
      <span className="text-base font-semibold text-gray-700">{oznaka}</span>
      {children}
    </label>
  );
}

/** Redko rabljena polja koraka: v oknu zložena, v celem obrazcu (nov recept) odprta. */
function RedkaPolja({ skrij, children }: { skrij: boolean; children: React.ReactNode }) {
  const B = useB();
  if (!skrij) return <>{children}</>;
  return (
    <details>
      <summary className="cursor-pointer py-4 text-lg font-semibold">{B.urejevalnik.vecMoznosti}</summary>
      <div className="flex flex-col gap-3">{children}</div>
    </details>
  );
}

const pokaziNapake = (el: HTMLElement | null) => el?.scrollIntoView({ block: "center" });

/** Brez naslova: vsebina okna, ki ima svoj naslov. */
function Razdelek({ naslov, children }: { naslov: string | null; children: React.ReactNode }) {
  if (naslov === null) return <>{children}</>;
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-gray-300 p-4">
      <h2 className="text-2xl font-bold">{naslov}</h2>
      {children}
    </section>
  );
}

function Premikanje({ i, n, premakni, odstrani }: { i: number; n: number; premakni: (d: -1 | 1) => void; odstrani: () => void }) {
  const B = useB();
  return (
    <div className="flex gap-1">
      <button type="button" aria-label={B.urejevalnik.gor} disabled={i === 0} onClick={() => premakni(-1)} className={majhenGumb}>
        <ArrowUp size={22} />
      </button>
      <button type="button" aria-label={B.urejevalnik.dol} disabled={i === n - 1} onClick={() => premakni(1)} className={majhenGumb}>
        <ArrowDown size={22} />
      </button>
      <button type="button" aria-label={B.urejevalnik.odstrani} onClick={odstrani} className={`${majhenGumb} text-red-800`}>
        <Trash2 size={22} />
      </button>
    </div>
  );
}

/** Seznam kratkih besedil (pripomočki, KKT). */
function SeznamBesedil({
  vrednost,
  onChange,
  oznaka,
  stevilcne = false,
}: {
  vrednost: Vrsta[];
  onChange: (v: Vrsta[]) => void;
  oznaka: string;
  stevilcne?: boolean; // vrstica je lahko številčna KKT z mejama
}) {
  const B = useB();
  const meja = (x: Vrsta, m: MejaU | null) => onChange(vrednost.map((y) => (y.uid === x.uid ? { ...y, meja: m } : y)));
  return (
    <div className="flex flex-col gap-2">
      {vrednost.map((x, i) => (
        <div key={x.uid} className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <input
              value={x.t}
              onChange={(e) => onChange(vrednost.map((y) => (y.uid === x.uid ? { ...y, t: e.target.value } : y)))}
              aria-label={`${oznaka} ${i + 1}`}
              className={`${polje} flex-1`}
            />
            <Premikanje
              i={i}
              n={vrednost.length}
              premakni={(d) => onChange(premakni(vrednost, i, d))}
              odstrani={() => onChange(vrednost.filter((y) => y.uid !== x.uid))}
            />
          </div>
          {stevilcne && (
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex min-h-10 items-center gap-2 text-lg">
                <input
                  type="checkbox"
                  checked={!!x.meja}
                  onChange={(e) => meja(x, e.target.checked ? { enota: "°C", min: "", max: "" } : null)}
                  className="h-6 w-6"
                />
                {B.urejevalnik.stevilcna}
              </label>
              {x.meja &&
                (["min", "max", "enota"] as const).map((p) => (
                  <label key={p} className="flex flex-col gap-1 text-base font-semibold text-gray-700">
                    {B.urejevalnik.meje[p]}
                    <input value={x.meja![p]} onChange={(e) => meja(x, { ...x.meja!, [p]: e.target.value })} className={`${polje} w-28`} />
                  </label>
                ))}
            </div>
          )}
        </div>
      ))}
      <button type="button" onClick={() => onChange([...vrednost, { uid: uid(), t: "" }])} className={dodajGumb}>
        <Plus size={22} /> {B.urejevalnik.dodaj}
      </button>
    </div>
  );
}

// --- Urejevalnik --------------------------------------------------------------

export type Sklop = "osnovno" | "sestavine" | "pripomocki" | "kktPred" | "embalaza" | "koraki";
export type PodatkiUrejanja = {
  surovine: Surovina[];
  vloge: DelovnaVloga[];
  oprema: Oprema[];
  predlogi: { kategorije: string[] };
};

/** Brez `sklop`: cel obrazec (nov recept). S `sklop`: samo ta del v oknu, z `vrstica` samo en korak ali sestavina (mesto v receptu); shrani se vedno cel recept, ostali deli nespremenjeni. */
export function Urejevalnik({
  recept,
  surovine: zacetneSurovine,
  vloge,
  oprema,
  predlogi,
  sklop,
  vrstica,
  zapri,
}: PodatkiUrejanja & {
  recept: Recept | null;
  sklop?: Sklop;
  vrstica?: number;
  zapri?: () => void;
}) {
  const B = useB();
  const router = useRouter();
  const [s, setS] = useState<Stanje>(() => zacetnoStanje(recept));
  const [surovine, setSurovine] = useState(zacetneSurovine);
  const [samo] = useState(() => (vrstica === undefined ? null : ((sklop === "koraki" ? s.koraki : s.sestavine)[vrstica]?.uid ?? null)));
  const [napake, setNapake] = useState<string[]>([]);
  const [poskus, setPoskus] = useState(0);
  const [shranjujem, zacni] = useTransition();
  const besedilaKorakov = useRef(new Map<string, HTMLTextAreaElement>());

  const nastavi = <K extends keyof Stanje>(k: K, v: Stanje[K]) => setS((x) => ({ ...x, [k]: v }));
  const vsebina = vVsebino(s, surovine);

  // Sprotno preverjanje (strežnik preveri še enkrat ob shranjevanju)
  const sprotneNapake = useMemo(() => {
    try {
      preveriRecept(vsebina, surovine);
      return [];
    } catch (e) {
      return e instanceof NapakaRecepta ? e.napake : [String(e)];
    }
  }, [vsebina, surovine]);

  const vsotaG = vsebina.sestavine.reduce((a, x) => a + (x.kolicinaG > 0 ? x.kolicinaG : 0), 0);
  const zaPreracun: ReceptVsebina = { ...vsebina, osnovnaSarzaG: vsotaG || 1, embalaza: vsebina.embalaza.map((e, i) => ({ ...e, vsebinaG: e.vsebinaG || 1, prioriteta: i + 1 })) } as ReceptVsebina;
  const preracun = preracunaj(zaPreracun, { nacin: "sarze", sarze: 1, kosi: {} });
  const spremenljivke = razpolozljiveSpremenljivke(zaPreracun).filter((x) => /^[a-z]/.test(x));

  // Alergeni surovin, ki jih v receptu še ni
  const vpisaniAlergeni = s.alergeni.split(",").map((x) => x.trim()).filter(Boolean);
  const manjkajociAlergeni = [
    ...new Set(s.sestavine.flatMap((x) => surovine.find((y) => y.id === x.surovinaId)?.alergeni ?? [])),
  ].filter((a) => !vpisaniAlergeni.some((v) => v.toLocaleLowerCase("sl") === a.toLocaleLowerCase("sl")));

  const aktivne = surovine.filter((x) => x.aktivna || s.sestavine.some((y) => y.surovinaId === x.id));
  // Sestavine so samo prave surovine; embalaža in nalepke gredo v »material« pri embalaži.
  const zaSestavine = aktivne.filter((x) => x.vrsta === "surovina" || s.sestavine.some((y) => y.surovinaId === x.id));

  function izberiSurovino(u: string, surovinaId: string) {
    setS((x) => {
      const drugi = x.sestavine.filter((y) => y.uid !== u).map((y) => y.kljuc);
      return {
        ...x,
        sestavine: x.sestavine.map((y) => {
          if (y.uid !== u) return y;
          const su = surovine.find((z) => z.id === surovinaId);
          return { ...y, surovinaId, kljuc: y.kljucAuto && su ? kljucIzImena(su.ime, drugi) : y.kljuc };
        }),
      };
    });
  }

  function vstavi(korakUid: string, kljuc: string) {
    const el = besedilaKorakov.current.get(korakUid);
    const k = s.koraki.find((x) => x.uid === korakUid)!;
    const z = el?.selectionStart ?? k.besedilo.length;
    const novo = `${k.besedilo.slice(0, z)}{${kljuc}}${k.besedilo.slice(el?.selectionEnd ?? z)}`;
    nastavi("koraki", s.koraki.map((x) => (x.uid === korakUid ? { ...x, besedilo: novo } : x)));
    requestAnimationFrame(() => el?.focus());
  }

  function shrani() {
    setPoskus((n) => n + 1);
    zacni(async () => {
      const r = await shraniReceptAkcija(recept?.id ?? null, vsebina);
      if (!r.ok) return setNapake(r.napake);
      setNapake([]);
      if (zapri) zapri();
      else router.push(`/recepti/${r.vrednost}`);
      router.refresh();
    });
  }

  async function dodajNovoSurovino(ime: string): Promise<string | null> {
    const r = await dodajSurovinoAkcija({ ime, enota: "g" });
    if (!r.ok) {
      setNapake(r.napake);
      return null;
    }
    setSurovine((x) => [...x, r.vrednost].sort((a, b) => a.ime.localeCompare(b.ime, "sl")));
    setNapake([]);
    return r.vrednost.id;
  }

  const imeKoraka = (y: KorakU, j: number) => `${j + 1}. ${y.besedilo.slice(0, 40)}`;
  const kljuciKorakov = s.koraki.map((k) => k.kljuc);
  // Sestavina brez veljavnega koraka (tudi po izbrisu koraka) je »pred začetkom«.
  const vKoraku = (x: { korakKljuc: string }) => (kljuciKorakov.includes(x.korakKljuc) ? x.korakKljuc : "");
  const dodajSestavino = (korakKljuc: string) =>
    nastavi("sestavine", [...s.sestavine, { uid: uid(), kljuc: "", kljucAuto: true, surovinaId: "", kolicinaG: "", korakKljuc }]);

  const vrsticaSestavine = (x: SestavinaU) => {
    const i = s.sestavine.indexOf(x);
    return (
      <div key={x.uid} className="flex flex-col gap-2 rounded-xl bg-gray-50 p-3 md:flex-row md:items-end">
        <Polje oznaka={B.urejevalnik.surovina}>
          <IzbiraSurovine
            vrednost={x.surovinaId}
            surovine={zaSestavine}
            naIzbiro={(id) => izberiSurovino(x.uid, id)}
            dodaj={async (ime) => {
              const id = await dodajNovoSurovino(ime);
              if (id) izberiSurovino(x.uid, id);
            }}
          />
        </Polje>
        <Polje oznaka={B.urejevalnik.kolicinaG}>
          <input
            inputMode="decimal"
            value={x.kolicinaG}
            onChange={(e) => nastavi("sestavine", s.sestavine.map((y) => (y.uid === x.uid ? { ...y, kolicinaG: e.target.value } : y)))}
            className={`${polje} md:w-32`}
          />
        </Polje>
        <Polje oznaka={B.urejevalnik.korakSestavine}>
          <select
            value={vKoraku(x)}
            onChange={(e) => nastavi("sestavine", s.sestavine.map((y) => (y.uid === x.uid ? { ...y, korakKljuc: e.target.value } : y)))}
            className={`${polje} md:w-56`}
          >
            <option value="">{B.urejevalnik.predZacetkom}</option>
            {s.koraki.map((y, j) => (
              <option key={y.kljuc} value={y.kljuc}>
                {imeKoraka(y, j)}
              </option>
            ))}
          </select>
        </Polje>
        {!samo && (
          <Premikanje
            i={i}
            n={s.sestavine.length}
            premakni={(d) => nastavi("sestavine", premakni(s.sestavine, i, d))}
            odstrani={() => nastavi("sestavine", s.sestavine.filter((y) => y.uid !== x.uid))}
          />
        )}
      </div>
    );
  };

  const vrsticaEmbalaze = (e: EmbalazaU) => {
    const i = s.embalaza.indexOf(e);
          const spremeni = (v: Partial<EmbalazaU>) =>
            nastavi("embalaza", s.embalaza.map((y) => (y.uid === e.uid ? { ...y, ...v } : y)));
          return (
            <div key={e.uid} className="flex flex-col gap-2 rounded-xl bg-gray-50 p-3 md:flex-row md:flex-wrap md:items-end">
              <Polje oznaka={B.urejevalnik.embIme}>
                <input
                  value={e.ime}
                  onChange={(ev) =>
                    spremeni({
                      ime: ev.target.value,
                      ...(e.kljucAuto
                        ? { kljuc: kljucIzImena(ev.target.value, [...s.embalaza.filter((y) => y.uid !== e.uid).map((y) => y.kljuc), ...s.sestavine.map((y) => y.kljuc)]) }
                        : {}),
                    })
                  }
                  className={`${polje} md:w-72`}
                />
              </Polje>
              <Polje oznaka={B.urejevalnik.embVsebina}>
                <input inputMode="decimal" value={e.vsebinaG} onChange={(ev) => spremeni({ vsebinaG: ev.target.value })} className={`${polje} md:w-28`} />
              </Polje>
              <Polje oznaka={B.urejevalnik.embKupec}>
                <input value={e.kupec} onChange={(ev) => spremeni({ kupec: ev.target.value })} className={`${polje} md:w-32`} />
              </Polje>
              <Polje oznaka={B.urejevalnik.spremenljivka}>
                <input value={e.kljuc} onChange={(ev) => spremeni({ kljuc: ev.target.value, kljucAuto: false })} className={`${polje} font-mono md:w-40`} />
              </Polje>
              <label className="flex min-h-10 items-center gap-2 text-lg">
                <input type="checkbox" checked={e.nalepka} onChange={(ev) => spremeni({ nalepka: ev.target.checked })} className="h-7 w-7" />
                {B.urejevalnik.embNalepka}
              </label>
              <Polje oznaka={B.urejevalnik.korakSestavine}>
                <select value={vKoraku(e)} onChange={(ev) => spremeni({ korakKljuc: ev.target.value })} className={`${polje} md:w-56`}>
                  <option value="">{B.urejevalnik.predZacetkom}</option>
                  {s.koraki.map((y, j) => (
                    <option key={y.kljuc} value={y.kljuc}>
                      {imeKoraka(y, j)}
                    </option>
                  ))}
                </select>
              </Polje>
              <div className="flex w-full flex-col gap-2 rounded-lg border border-gray-300 bg-white p-3">
                <span className="text-lg font-semibold">{B.urejevalnik.embMaterial}</span>
                {e.material.map((m) => {
                  const spremeniM = (v: Partial<MaterialU>) =>
                    spremeni({ material: e.material.map((y) => (y.uid === m.uid ? { ...y, ...v } : y)) });
                  return (
                    <div key={m.uid} className="flex flex-wrap items-center gap-2">
                      <select
                        value={m.surovinaId}
                        onChange={(ev) => spremeniM({ surovinaId: ev.target.value })}
                        aria-label={B.urejevalnik.izberiSurovino}
                        className={`${polje} min-w-0 flex-1 md:max-w-md`}
                      >
                        <option value="">{B.urejevalnik.izberiSurovino}</option>
                        {[...aktivne]
                          .sort((a, b) => Number(a.vrsta === "surovina") - Number(b.vrsta === "surovina") || a.ime.localeCompare(b.ime, "sl"))
                          .map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.ime} ({B.surovine.vrste[x.vrsta]})
                            </option>
                          ))}
                      </select>
                      <input
                        inputMode="decimal"
                        value={m.kolicina}
                        onChange={(ev) => spremeniM({ kolicina: ev.target.value })}
                        aria-label={B.urejevalnik.matKolicina}
                        placeholder={B.urejevalnik.matKolicina}
                        className={`${polje} w-28`}
                      />
                      <button
                        type="button"
                        onClick={() => spremeni({ material: e.material.filter((y) => y.uid !== m.uid) })}
                        aria-label={B.urejevalnik.odstrani}
                        className="flex min-h-10 min-w-11 items-center justify-center rounded-xl bg-gray-200"
                      >
                        <Trash2 size={22} />
                      </button>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => spremeni({ material: [...e.material, { uid: uid(), surovinaId: "", kolicina: "1" }] })}
                  className={dodajGumb}
                >
                  <Plus size={22} /> {B.urejevalnik.dodajMaterial}
                </button>
              </div>
              <Premikanje
                i={i}
                n={s.embalaza.length}
                premakni={(d) => nastavi("embalaza", premakni(s.embalaza, i, d))}
                odstrani={() => nastavi("embalaza", s.embalaza.filter((y) => y.uid !== e.uid))}
              />
            </div>
          );
  };
  const dodajEmbalazo = (korakKljuc: string) =>
    nastavi("embalaza", [...s.embalaza, { uid: uid(), kljuc: "", kljucAuto: true, ime: "", vsebinaG: "", kupec: "Taprav", nalepka: true, korakKljuc, material: [] }]);

  const kaze = (x: Sklop) => !sklop || sklop === x;
  const prikazNapak = napake.length ? napake : poskus ? sprotneNapake : [];

  return (
    <div className={`flex flex-col gap-4 ${sklop ? "" : "pb-28"}`}>
      <div className={sklop ? "contents" : "flex flex-col gap-4 xl:grid xl:grid-cols-2 xl:items-start"}><div className={sklop ? "contents" : "flex flex-col gap-4"}>
      {kaze("osnovno") && (
      <Razdelek naslov={sklop ? null : B.urejevalnik.osnovno}>
        <div className="grid gap-3 md:grid-cols-2">
          <Polje oznaka={B.urejevalnik.ime} siroko>
            <input value={s.ime} onChange={(e) => nastavi("ime", e.target.value)} className={polje} />
          </Polje>
          <Polje oznaka={B.urejevalnik.stevilka}>
            <input inputMode="numeric" value={s.stevilka} onChange={(e) => nastavi("stevilka", e.target.value)} className={polje} />
          </Polje>
          <Polje oznaka={B.urejevalnik.kategorija}>
            <input list="predlogi-kategorija" value={s.kategorija} onChange={(e) => nastavi("kategorija", e.target.value)} className={polje} />
            <datalist id="predlogi-kategorija">{predlogi.kategorije.map((x) => <option key={x} value={x} />)}</datalist>
          </Polje>
          <Polje oznaka={B.urejevalnik.rok}>
            <input inputMode="numeric" value={s.rokUporabeDni} onChange={(e) => nastavi("rokUporabeDni", e.target.value)} className={polje} />
          </Polje>
          {/* »shranjevanje« je skrito (zadostuje skladišče); vrednost ostane v stanju in se shrani nespremenjena */}
          <Polje oznaka={B.zaloga.skladisce}>
            <select value={s.skladisce} onChange={(e) => nastavi("skladisce", e.target.value)} className={polje}>
              <option value="">{B.zaloga.skladisca.brez}</option>
              {SKLADISCA.map((x) => (
                <option key={x} value={x}>{B.zaloga.skladisca[x]}</option>
              ))}
            </select>
          </Polje>
          {/* »vrsta naloge« je skrita; vrednost ostane v stanju in se shrani nespremenjena */}
          <Polje oznaka={B.vrsteNalog.min}>
            <input inputMode="decimal" value={s.sarzaMinKg} onChange={(e) => nastavi("sarzaMinKg", e.target.value)} className={polje} />
          </Polje>
          <Polje oznaka={B.vrsteNalog.max}>
            <input inputMode="decimal" value={s.sarzaMaxKg} onChange={(e) => nastavi("sarzaMaxKg", e.target.value)} className={polje} />
          </Polje>
          <Polje oznaka={B.vrsteNalog.dan}>
            <select value={s.najzgodnejeDan} onChange={(e) => nastavi("najzgodnejeDan", e.target.value)} className={polje}>
              <option value="">{B.vrsteNalog.brezDneva}</option>
              {B.vrsteNalog.dnevi.map((ime, i) => (
                <option key={ime} value={i + 1}>{ime}</option>
              ))}
            </select>
          </Polje>
          <Polje oznaka={B.urejevalnik.izgube}>
            <input inputMode="decimal" value={s.izgubePct} onChange={(e) => nastavi("izgubePct", e.target.value)} className={polje} />
          </Polje>
          <Polje oznaka={B.urejevalnik.lastnik}>
            <select value={s.lastnikVlogaId} onChange={(e) => nastavi("lastnikVlogaId", e.target.value)} className={polje}>
              <option value="">{B.urejevalnik.brezLastnika}</option>
              {vloge.map((v) => (
                <option key={v.id} value={v.id}>{v.ime}</option>
              ))}
            </select>
          </Polje>
          <Polje oznaka={B.urejevalnik.alergeni} siroko>
            <input value={s.alergeni} onChange={(e) => nastavi("alergeni", e.target.value)} className={polje} />
          </Polje>
        </div>
        {manjkajociAlergeni.length > 0 && (
          <p className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-100 p-3 text-lg text-amber-950">
            {B.urejevalnik.predlogAlergenov(manjkajociAlergeni.join(", "))}
            <button
              type="button"
              onClick={() => nastavi("alergeni", [...vpisaniAlergeni, ...manjkajociAlergeni].join(", "))}
              className={dodajGumb}
            >
              {B.urejevalnik.prevzemi}
            </button>
          </p>
        )}
        <h3 className="text-lg font-bold">{B.urejevalnik.stdCasi}</h3>
        <div className="grid grid-cols-3 gap-3">
          {(["stdCasPripravaMin", "stdCasDeloMin", "stdCasPospravljanjeMin"] as const).map((k, i) => (
            <Polje key={k} oznaka={B.recepti.faze[(["priprava", "delo", "pospravljanje"] as const)[i]]}>
              <input inputMode="decimal" value={s[k]} onChange={(e) => nastavi(k, e.target.value)} className={polje} />
            </Polje>
          ))}
        </div>
        <label className="flex min-h-10 items-center gap-3 text-lg">
          <input type="checkbox" checked={s.aktiven} onChange={(e) => nastavi("aktiven", e.target.checked)} className="h-7 w-7" />
          {B.urejevalnik.aktiven}
        </label>
      </Razdelek>
      )}

      {kaze("sestavine") && (
      <Razdelek naslov={sklop ? null : B.urejevalnik.sestavine}>
        {!sklop && <p className="text-base text-gray-700">{B.urejevalnik.predZacetkomOpis}</p>}
        {s.sestavine.filter((x) => (samo ? x.uid === samo : sklop || !vKoraku(x))).map(vrsticaSestavine)}
        {!samo && (
          <button type="button" onClick={() => dodajSestavino("")} className={dodajGumb}>
            <Plus size={22} /> {B.urejevalnik.dodajSestavino}
          </button>
        )}
        <p className="text-xl font-semibold">{B.urejevalnik.osnovnaSarza(fmt(vsotaG / 1000, 3))}</p>
      </Razdelek>
      )}

      {kaze("pripomocki") && (
      <Razdelek naslov={sklop ? null : B.urejevalnik.pripomocki}>
        <SeznamBesedil vrednost={s.pripomocki} onChange={(v) => nastavi("pripomocki", v)} oznaka={B.urejevalnik.pripomocki} />
      </Razdelek>
      )}

      {kaze("kktPred") && (
      <Razdelek naslov={sklop ? null : B.urejevalnik.kktPred}>
        <SeznamBesedil vrednost={s.kktPredZacetkom} onChange={(v) => nastavi("kktPredZacetkom", v)} oznaka={B.urejevalnik.kktPred} />
      </Razdelek>
      )}

      {kaze("embalaza") && (
      <Razdelek naslov={sklop ? null : B.urejevalnik.embalaza}>
        {sklop && <p className="text-base text-gray-700">{B.urejevalnik.embalaza}</p>}
        {s.embalaza.filter((e) => sklop || !vKoraku(e)).map(vrsticaEmbalaze)}
        <button
          type="button"
          onClick={() => dodajEmbalazo("")}
          className={dodajGumb}
        >
          <Plus size={22} /> {B.urejevalnik.dodajEmbalazo}
        </button>
      </Razdelek>
      )}

      </div>
      {kaze("koraki") && (
      <Razdelek naslov={sklop ? null : B.urejevalnik.koraki}>
        {s.koraki.map((k, i) => {
          if (samo && k.uid !== samo) return null;
          const spremeni = (v: Partial<KorakU>) => nastavi("koraki", s.koraki.map((y) => (y.uid === k.uid ? { ...y, ...v } : y)));
          const stroj = oprema.find((o) => o.id === k.opremaId);
          const izbira = (seznam: "predTem" | "vzporedno", kljuc: string, oznaka: string) => (
            <label key={kljuc} className="flex min-h-10 items-center gap-2 text-lg">
              <input
                type="checkbox"
                checked={k[seznam].includes(kljuc)}
                onChange={(e) => spremeni({ [seznam]: e.target.checked ? [...k[seznam], kljuc] : k[seznam].filter((x) => x !== kljuc) })}
                className="h-6 w-6 shrink-0"
              />
              {oznaka}
            </label>
          );
          return (
            <div key={k.uid} className="flex flex-col gap-3 rounded-xl border-2 border-gray-300 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xl font-bold">{i + 1}.</span>
                <select value={k.faza} onChange={(e) => spremeni({ faza: e.target.value as Faza })} aria-label={B.urejevalnik.faza} className={`${polje} flex-1`}>
                  {(["priprava", "delo", "pospravljanje"] as const).map((f) => (
                    <option key={f} value={f}>
                      {B.recepti.faze[f]}
                    </option>
                  ))}
                </select>
                {!samo && (
                  <Premikanje
                    i={i}
                    n={s.koraki.length}
                    premakni={(d) => nastavi("koraki", premakni(s.koraki, i, d))}
                    odstrani={() => nastavi("koraki", s.koraki.filter((y) => y.uid !== k.uid))}
                  />
                )}
              </div>
              <textarea
                ref={(el) => {
                  if (el) besedilaKorakov.current.set(k.uid, el);
                  else besedilaKorakov.current.delete(k.uid);
                }}
                value={k.besedilo}
                onChange={(e) => spremeni({ besedilo: e.target.value })}
                rows={samo ? 6 : 3}
                aria-label={`${B.urejevalnik.besedilo} ${i + 1}`}
                placeholder={B.urejevalnik.besedilo}
                className="rounded-xl border border-gray-300 p-3 text-lg"
              />
              {!sklop && (<>
              <span className="text-base font-semibold text-gray-700">{B.urejevalnik.sestavineKoraka}</span>
              {s.sestavine.filter((x) => vKoraku(x) === k.kljuc).map(vrsticaSestavine)}
              <button type="button" onClick={() => dodajSestavino(k.kljuc)} className={dodajGumb}>
                <Plus size={22} /> {B.urejevalnik.dodajSestavino}
              </button>
              <span className="text-base font-semibold text-gray-700">{B.urejevalnik.embalazaKoraka}</span>
              {s.embalaza.filter((x) => vKoraku(x) === k.kljuc).map(vrsticaEmbalaze)}
              <button type="button" onClick={() => dodajEmbalazo(k.kljuc)} className={dodajGumb}>
                <Plus size={22} /> {B.urejevalnik.dodajEmbalazo}
              </button>
              </>)}
              <details>
                <summary className="min-h-10 cursor-pointer text-base text-gray-700">{B.urejevalnik.vstavi}</summary>
              <div className="flex flex-wrap items-center gap-2">
                {spremenljivke.map((v) => (
                  <button key={v} type="button" onClick={() => vstavi(k.uid, v)} className="min-h-10 rounded-lg bg-green-100 px-2 font-mono text-base text-green-900">
                    {`{${v}}`}
                  </button>
                ))}
              </div>
              </details>
              {!sklop && k.besedilo && (
                <p className="rounded-lg bg-gray-50 p-2 text-lg">
                  <span className="text-gray-600">{B.urejevalnik.predogled} </span>
                  {besediloKoraka(k.besedilo, zaPreracun, preracun).map((d, j) => (d.tip === "vrednost" ? <b key={j}>{d.vsebina}</b> : <span key={j}>{d.vsebina}</span>))}
                </p>
              )}
              <RedkaPolja skrij={!!sklop}>
              <div className="grid gap-3 md:grid-cols-4">
                <Polje oznaka={B.korak.tip}>
                  <select value={k.tip} onChange={(e) => spremeni({ tip: e.target.value as TipKoraka })} className={polje}>
                    {TIPI_KORAKA.map((x) => (
                      <option key={x} value={x}>{B.korak.tipi[x]}</option>
                    ))}
                  </select>
                </Polje>
                <Polje oznaka={B.korak.stdCas}>
                  <input inputMode="decimal" value={k.stdCasMin} onChange={(e) => spremeni({ stdCasMin: e.target.value })} className={polje} />
                </Polje>
                <Polje oznaka={B.korak.skaliranje}>
                  <select value={k.skaliranje} onChange={(e) => spremeni({ skaliranje: e.target.value as Skaliranje })} className={polje}>
                    {SKALIRANJA.map((x) => (
                      <option key={x} value={x}>{B.korak.skaliranja[x]}</option>
                    ))}
                  </select>
                </Polje>
                {k.tip === "aktivno" && (
                  <Polje oznaka={B.korak.minOseb}>
                    <input inputMode="numeric" value={k.minOseb} onChange={(e) => spremeni({ minOseb: e.target.value })} className={polje} />
                  </Polje>
                )}
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <Polje oznaka={B.urejevalnik.pogoj}>
                  <input value={k.pogoj} onChange={(e) => spremeni({ pogoj: e.target.value })} className={`${polje} font-mono`} />
                </Polje>
                <Polje oznaka={k.tip === "cakanje" ? B.korak.minCakanje : B.urejevalnik.timer}>
                  <input inputMode="decimal" value={k.timerMin} onChange={(e) => spremeni({ timerMin: e.target.value })} className={polje} />
                </Polje>
                <Polje oznaka={B.urejevalnik.video}>
                  <input value={k.videoUrl} onChange={(e) => spremeni({ videoUrl: e.target.value })} className={polje} />
                </Polje>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <Polje oznaka={B.urejevalnik.stroj}>
                  <select value={k.opremaId} onChange={(e) => spremeni({ opremaId: e.target.value })} className={polje}>
                    <option value="">–</option>
                    {oprema.filter((o) => (o.aktivna && o.vrsta !== "pribor") || o.id === k.opremaId).map((o) => (
                      <option key={o.id} value={o.id}>{o.ime}</option>
                    ))}
                  </select>
                </Polje>
                {k.opremaId && (
                  <Polje oznaka={B.urejevalnik.strojMin}>
                    <input inputMode="decimal" value={k.opremaMin} onChange={(e) => spremeni({ opremaMin: e.target.value })} className={polje} />
                  </Polje>
                )}
                {k.opremaId && (
                  <Polje oznaka={B.korak.kapaciteta(stroj?.enota ?? "", stroj?.kapaciteta ?? null)}>
                    <input inputMode="decimal" value={k.opremaKolicina} onChange={(e) => spremeni({ opremaKolicina: e.target.value })} className={polje} />
                  </Polje>
                )}
              </div>
              {k.tip === "cakanje" && (
                <label className="flex min-h-10 items-center gap-2 text-lg">
                  <input type="checkbox" checked={k.cakanjeDlje} onChange={(e) => spremeni({ cakanjeDlje: e.target.checked })} className="h-6 w-6 shrink-0" />
                  {B.korak.dlje}
                </label>
              )}
              <details>
                <summary className="min-h-10 cursor-pointer text-lg font-semibold">
                  {B.korak.odvisnosti(k.predTem.length, k.vzporedno.length)}
                </summary>
                <div className="grid gap-3 md:grid-cols-2">
                  <fieldset>
                    <legend className="text-base font-semibold text-gray-700">{B.korak.predTem}</legend>
                    {s.koraki.map((y, j) => (y.uid !== k.uid && (j < i || k.predTem.includes(y.kljuc)) ? izbira("predTem", y.kljuc, imeKoraka(y, j)) : null))}
                  </fieldset>
                  <fieldset>
                    <legend className="text-base font-semibold text-gray-700">{B.korak.vzporedno}</legend>
                    {izbira("vzporedno", DRUGI_IZDELKI, B.korak.drugi)}
                    {s.koraki.map((y, j) => (y.uid !== k.uid ? izbira("vzporedno", y.kljuc, imeKoraka(y, j)) : null))}
                  </fieldset>
                </div>
              </details>
              <span className="text-base font-semibold text-gray-700">{B.urejevalnik.kkt}</span>
              <SeznamBesedil stevilcne vrednost={k.kkt} onChange={(v) => spremeni({ kkt: v })} oznaka={B.urejevalnik.kkt} />
              </RedkaPolja>
            </div>
          );
        })}
        {!samo && (
        <button
          type="button"
          onClick={() => nastavi("koraki", [...s.koraki, { uid: uid(), faza: "delo", besedilo: "", pogoj: "", timerMin: "", videoUrl: "", opremaId: "", opremaMin: "", opremaKolicina: "", kljuc: novKljucKoraka(), tip: "aktivno", minOseb: "1", stdCasMin: "", skaliranje: "sorazmerno", predTem: [], vzporedno: [], cakanjeDlje: false, kkt: [] }])}
          className={dodajGumb}
        >
          <Plus size={22} /> {B.urejevalnik.dodajKorak}
        </button>
        )}
      </Razdelek>
      )}
      </div>

      {prikazNapak.length > 0 && (
        // ključ: ob vsakem poskusu shranjevanja se seznam znova pokaže na zaslonu
        <div key={poskus} ref={pokaziNapake} role="alert" className="rounded-xl bg-red-100 p-4 text-lg text-red-900">
          <p className="font-bold">{B.urejevalnik.napake}</p>
          <ul className="list-disc pl-6">
            {prikazNapak.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      {zapri ? (
        <SpodnjaVrstica vOknu>
          <button type="button" onClick={zapri} disabled={shranjujem} className="min-h-14 flex-1 rounded-xl bg-gray-200 px-4 text-lg font-semibold">
            {B.splosno.preklici}
          </button>
          <button type="button" onClick={shrani} disabled={shranjujem} className="min-h-14 flex-1 rounded-xl bg-green-800 px-4 text-lg font-semibold text-white active:bg-green-900 disabled:opacity-40">
            {B.urejevalnik.shraniSklop}
          </button>
        </SpodnjaVrstica>
      ) : (
      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-10 border-t border-gray-300 bg-white p-3 lg:bottom-0 lg:left-28">
        <button
          type="button"
          onClick={shrani}
          disabled={shranjujem}
          className="flex min-h-11 w-full items-center justify-center gap-3 rounded-2xl bg-green-800 text-2xl font-bold text-white active:bg-green-900 disabled:opacity-40"
        >
          <Save size={28} /> {B.urejevalnik.shrani}
        </button>
      </div>
      )}
    </div>
  );
}
