"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Pencil, Plus, X } from "lucide-react";
import { useB } from "@/components/jezik";
import type { FiksnaNaloga, Recept } from "@/lib/podatki/tipi";
import { preracunaj, privzetoNarocilo, type Narocilo } from "@/lib/preracun";
import { IzbiraKolicine } from "@/components/izbira-kolicine";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { isci } from "@/lib/iskanje";
import { dodajFiksnoAkcija, nastaviFiksnoAkcija, urediFiksnoAkcija } from "../../plan-akcije";

const izbira = (a: boolean) => `min-h-10 rounded-xl px-2 text-center text-lg leading-tight font-semibold ${a ? "bg-green-800 text-white" : "bg-gray-200"}`;
const gumb = "flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-lg font-bold";

type Fiksna = FiksnaNaloga & { kolicina: string | null };
/** Kaj je odprto v obrazcu: nova naloga na dan (teden) ali urejanje obstoječe. */
type Odprto = { dan: number; teden: number; naloga?: Fiksna };

export function FiksneNaloge({ fiksne: vse, recepti, tednov }: { tednov?: number; fiksne: Fiksna[]; recepti: Recept[] }) {
  // »Odstrani« fiksno nalogo samo arhivira (nič se ne briše), zato se jih v seznamu ne kaže
  const fiksne = vse.filter((f) => f.aktivna);
  const B = useB();
  const router = useRouter();
  const [odprto, setOdprto] = useState<Odprto | null>(null);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  const aktivnost = (id: string, aktivna: boolean) =>
    zacni(async () => {
      const r = await nastaviFiksnoAkcija(id, aktivna);
      setNapaka(r.ok ? null : r.napaka);
      router.refresh();
    });

  const zaDan = (dan: number, teden: number) => fiksne.filter((f) => f.danVTednu === dan && (f.tedenCikla ?? 0) === (tednov ? teden : 0));

  const dan = (d: number, teden: number) => {
    const ime = B.fiksne.dnevi[d - 1];
    const tukaj = odprto?.dan === d && odprto.teden === teden;
    return (
      // brez cikla je vsak dan svoja kartica; v ciklu so dnevi že v kartici tedna, zato manjši naslov
      <div key={d} className={`flex flex-col gap-2 ${tednov ? "" : "rounded-xl border border-gray-300 p-3"}`}>
        <div className="flex items-center justify-between gap-3">
          <h3 className={`${tednov ? "text-lg" : "text-xl"} font-bold first-letter:uppercase`}>{ime}</h3>
          {!tukaj && (
            <button type="button" onClick={() => setOdprto({ dan: d, teden })} className={`${gumb} bg-gray-200`}>
              <Plus size={20} /> {B.fiksne.dodaj}
            </button>
          )}
        </div>
        {tukaj && !odprto.naloga && (
          <ObrazecFiksne key="nova" recepti={recepti} tednov={tednov} dan={d} teden={teden} zapri={() => setOdprto(null)} />
        )}
        <ul className="flex flex-col gap-2">
          {zaDan(d, teden).map((f) =>
            tukaj && odprto.naloga?.id === f.id ? (
              <li key={f.id}>
                <ObrazecFiksne key={f.id} recepti={recepti} tednov={tednov} dan={d} teden={teden} naloga={f} zapri={() => setOdprto(null)} />
              </li>
            ) : (
              <li
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-300 p-4"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-2 text-xl font-bold">
                    {f.receptId && <BookOpen size={20} className="text-green-900" />}
                    {f.receptIme ?? f.besedilo}
                    {f.poPotrebi && <span className="rounded-lg bg-amber-100 px-2 text-base font-semibold text-amber-900">{B.fiksne.poPotrebi}</span>}
                  </span>
                  {f.kolicina && <span className="text-gray-700">{f.kolicina}</span>}
                  {f.opomba && <span className="italic text-gray-700">{f.opomba}</span>}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setOdprto({ dan: d, teden, naloga: f })} className={`${gumb} bg-gray-200`}>
                    <Pencil size={20} /> {B.fiksne.uredi}
                  </button>
                  <button
                    type="button"
                    disabled={poteka}
                    onClick={() => aktivnost(f.id, false)}
                    aria-label={B.plan.odstrani}
                    title={B.plan.odstrani}
                    className={`${gumb} bg-gray-200 disabled:opacity-40`}
                  >
                    <X size={22} />
                  </button>
                </div>
              </li>
            ),
          )}
        </ul>
      </div>
    );
  };

  return (
    <div className={`flex flex-col gap-6 ${tednov ? "" : "lg:grid lg:grid-cols-2 lg:items-start 2xl:grid-cols-3"}`}>
      {napaka && <p className="lg:col-span-full rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      {fiksne.length === 0 && <p className="lg:col-span-full text-xl text-gray-600">{tednov ? B.cikel.ni : B.fiksne.ni}</p>}
      {tednov
        ? Array.from({ length: tednov }, (_, i) => (
            <section key={i} className="flex flex-col gap-4 rounded-xl border border-gray-300 p-4 lg:grid lg:grid-cols-2 lg:items-start 2xl:grid-cols-3"><h2 className="text-xl font-bold lg:col-span-full">{B.cikel.tedenSt(i + 1)}</h2>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => dan(d, i + 1))}
            </section>
          ))
        : [1, 2, 3, 4, 5, 6, 7].map((d) => dan(d, 1))}
    </div>
  );
}

function ObrazecFiksne({
  recepti,
  tednov,
  dan: danZacetni,
  teden: tedenZacetni,
  naloga,
  zapri,
}: {
  recepti: Recept[];
  tednov?: number;
  dan: number;
  teden: number;
  naloga?: Fiksna;
  zapri: () => void;
}) {
  const B = useB();
  const router = useRouter();
  const zacetniRecept = recepti.find((r) => r.id === naloga?.receptId) ?? recepti[0];
  const [dan, setDan] = useState(danZacetni);
  const [teden, setTeden] = useState(tedenZacetni);
  const [vrsta, setVrsta] = useState<"recept" | "prosta" | "obhod">(
    naloga ? (naloga.vrsta === "obhod" ? "obhod" : naloga.receptId ? "recept" : "prosta") : recepti.length ? "recept" : "prosta",
  );
  const [receptId, setReceptId] = useState(zacetniRecept?.id ?? "");
  const [besedilo, setBesedilo] = useState(naloga?.receptId || naloga?.vrsta === "obhod" ? "" : (naloga?.besedilo ?? ""));
  const [iskanje, setIskanje] = useState("");
  const [narocilo, setNarocilo] = useState<Narocilo>(() => naloga?.narocilo ?? privzetoNarocilo(zacetniRecept));
  const [opomba, setOpomba] = useState(naloga?.opomba ?? "");
  const [poPotrebi, setPoPotrebi] = useState(naloga?.poPotrebi ?? false);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  const recept = recepti.find((r) => r.id === receptId);
  const preracun = useMemo(() => (recept ? preracunaj(recept, narocilo) : null), [recept, narocilo]);

  const shrani = () =>
    zacni(async () => {
      const vnos = {
        danVTednu: dan,
        tedenCikla: tednov ? teden : null,
        receptId: vrsta === "recept" ? receptId : null,
        besedilo: vrsta === "prosta" ? besedilo : "",
        narocilo: vrsta === "recept" ? narocilo : null,
        opomba,
        poPotrebi: vrsta === "recept" && poPotrebi,
        vrsta: vrsta === "obhod" ? ("obhod" as const) : undefined,
      };
      const r = naloga ? await urediFiksnoAkcija(naloga.id, vnos) : await dodajFiksnoAkcija(vnos);
      if (!r.ok) return setNapaka(r.napaka);
      zapri();
      router.refresh();
    });

  return (
    <section className="flex flex-col gap-4 rounded-xl border-2 border-green-900 p-4">
      {naloga && (
        <>
          {tednov && (
            <label className="flex flex-col gap-2 text-xl font-bold">
              {B.cikel.teden}
              <select value={teden} onChange={(e) => setTeden(Number(e.target.value))} className="h-10 rounded-xl border border-gray-300 px-3 text-xl font-normal">
                {Array.from({ length: tednov }, (_, i) => (
                  <option key={i} value={i + 1}>{B.cikel.tedenSt(i + 1)}</option>
                ))}
              </select>
            </label>
          )}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-xl font-bold">{B.fiksne.prestavi}</legend>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-7">
              {B.fiksne.dnevi.map((d, i) => (
                <button key={d} type="button" onClick={() => setDan(i + 1)} className={izbira(dan === i + 1)}>
                  {d}
                </button>
              ))}
            </div>
          </fieldset>
        </>
      )}
      <div className="grid grid-cols-3 gap-2">
        <button type="button" className={izbira(vrsta === "recept")} onClick={() => setVrsta("recept")}>
          {B.plan.recept}
        </button>
        <button type="button" className={izbira(vrsta === "prosta")} onClick={() => setVrsta("prosta")}>
          {B.plan.prostaNaloga}
        </button>
        <button type="button" className={izbira(vrsta === "obhod")} onClick={() => setVrsta("obhod")}>
          {B.zaloga.obhod}
        </button>
      </div>
      {vrsta === "recept" ? (
        <>
          <IskalnoPolje vrednost={iskanje} naSpremembo={setIskanje} besedilo={B.plan.isciRecept} />
          <div className="flex flex-col gap-2">
            {isci(recepti, iskanje, (r) => `${r.stevilka ?? ""} ${r.ime} ${r.kategorija ?? ""}`).map((r) => (
              <button
                key={r.id}
                type="button"
                className={izbira(r.id === receptId)}
                onClick={() => {
                  setReceptId(r.id);
                  if (r.id !== receptId) setNarocilo(privzetoNarocilo(r));
                }}
              >
                {r.stevilka !== null && `${r.stevilka}. `}
                {r.ime}
              </button>
            ))}
          </div>
          {recept && preracun && <IzbiraKolicine recept={recept} narocilo={narocilo} onChange={setNarocilo} preracun={preracun} />}
          <label className="flex min-h-14 items-center gap-3 rounded-xl bg-gray-100 px-4 text-xl font-semibold">
            <input type="checkbox" checked={poPotrebi} onChange={(e) => setPoPotrebi(e.target.checked)} className="size-7 shrink-0" />
            <span className="flex flex-col">
              {B.fiksne.poPotrebi}
              <span className="text-base font-normal text-gray-700">{B.fiksne.poPotrebiOpis}</span>
            </span>
          </label>
        </>
      ) : vrsta === "obhod" ? null : (
        <label className="flex flex-col gap-2">
          <span className="text-xl font-bold">{B.plan.besediloNapis}</span>
          <input
            value={besedilo}
            onChange={(e) => setBesedilo(e.target.value)}
            placeholder={B.plan.besedilo}
            className="h-10 rounded-xl border border-gray-300 px-3 text-xl"
          />
        </label>
      )}
      <label className="flex flex-col gap-2">
        <span className="text-xl font-bold">{B.plan.opombaNapis}</span>
        <input
          value={opomba}
          onChange={(e) => setOpomba(e.target.value)}
          placeholder={B.plan.opomba}
          className="h-10 rounded-xl border border-gray-300 px-3 text-xl"
        />
      </label>
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      <SpodnjaVrstica>
        <button type="button" onClick={shrani} disabled={poteka} className={`${gumb} flex-1 bg-green-800 text-white disabled:opacity-40`}>
          {tednov ? B.cikel.shraniNalogo : B.fiksne.shrani}
        </button>
        <button type="button" onClick={zapri} className={`${gumb} bg-gray-200`}>
          {B.surovine.preklici}
        </button>
      </SpodnjaVrstica>
    </section>
  );
}
