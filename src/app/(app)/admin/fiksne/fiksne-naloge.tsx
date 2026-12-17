"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, BookOpen, Plus, RotateCcw } from "lucide-react";
import { useB } from "@/components/jezik";
import type { FiksnaNaloga, Recept } from "@/lib/podatki/tipi";
import { preracunaj, privzetoNarocilo, type Narocilo } from "@/lib/preracun";
import { IzbiraKolicine } from "@/components/izbira-kolicine";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { isci } from "@/lib/iskanje";
import { dodajFiksnoAkcija, nastaviFiksnoAkcija } from "../../plan-akcije";

const izbira = (a: boolean) => `min-h-10 rounded-xl px-4 text-lg font-semibold text-left ${a ? "bg-green-800 text-white" : "bg-gray-200"}`;
const gumb = "flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-lg font-bold";

export function FiksneNaloge({
  fiksne,
  recepti,
  tednov,
}: {
  /** Dolžina cikla: naloge so vezane na teden cikla (Admin → Ciklični plan). */
  tednov?: number;
  fiksne: (FiksnaNaloga & { kolicina: string | null })[];
  recepti: Recept[];
}) {
  const B = useB();
  const router = useRouter();
  const [odprto, setOdprto] = useState(false);
  const [dan, setDan] = useState(1);
  const [teden, setTeden] = useState(1);
  const [vrsta, setVrsta] = useState<"recept" | "prosta" | "obhod">(recepti.length ? "recept" : "prosta");
  const [receptId, setReceptId] = useState(recepti[0]?.id ?? "");
  const [besedilo, setBesedilo] = useState("");
  const [iskanje, setIskanje] = useState("");
  const [narocilo, setNarocilo] = useState<Narocilo>(() => privzetoNarocilo(recepti[0]));
  const [opomba, setOpomba] = useState("");
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  const recept = recepti.find((r) => r.id === receptId);
  const preracun = useMemo(() => (recept ? preracunaj(recept, narocilo) : null), [recept, narocilo]);

  const shrani = () =>
    zacni(async () => {
      const r = await dodajFiksnoAkcija({
        danVTednu: dan,
        tedenCikla: tednov ? teden : null,
        receptId: vrsta === "recept" ? receptId : null,
        besedilo: vrsta === "prosta" ? besedilo : "",
        narocilo: vrsta === "recept" ? narocilo : null,
        opomba,
        vrsta: vrsta === "obhod" ? "obhod" : undefined,
      });
      if (!r.ok) return setNapaka(r.napaka);
      setNapaka(null);
      setOdprto(false);
      setBesedilo("");
      setOpomba("");
      router.refresh();
    });

  const aktivnost = (id: string, aktivna: boolean) =>
    zacni(async () => {
      const r = await nastaviFiksnoAkcija(id, aktivna);
      setNapaka(r.ok ? null : r.napaka);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      {!odprto ? (
        <button type="button" onClick={() => setOdprto(true)} className={`${gumb} self-stretch bg-green-800 text-white md:self-end`}>
          <Plus size={24} /> {tednov ? B.cikel.nova : B.fiksne.nova}
        </button>
      ) : (
        <section className="flex flex-col gap-4 rounded-xl border-2 border-green-900 p-4">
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
            <legend className="mb-2 text-xl font-bold">{B.fiksne.dan}</legend>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-7">
              {B.fiksne.dnevi.map((d, i) => (
                <button key={d} type="button" onClick={() => setDan(i + 1)} className={izbira(dan === i + 1)}>
                  {d}
                </button>
              ))}
            </div>
          </fieldset>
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
              {recept && preracun && (
                <IzbiraKolicine recept={recept} narocilo={narocilo} onChange={setNarocilo} preracun={preracun} />
              )}
            </>
          ) : vrsta === "obhod" ? null : (
            <input
              value={besedilo}
              onChange={(e) => setBesedilo(e.target.value)}
              placeholder={B.plan.besedilo}
              aria-label={B.plan.besedilo}
              className="h-10 rounded-xl border border-gray-300 px-3 text-xl"
            />
          )}
          <input
            value={opomba}
            onChange={(e) => setOpomba(e.target.value)}
            placeholder={B.plan.opomba}
            aria-label={B.plan.opomba}
            className="h-10 rounded-xl border border-gray-300 px-3 text-xl"
          />
          {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={shrani} disabled={poteka} className={`${gumb} flex-1 bg-green-800 text-white disabled:opacity-40`}>
              {tednov ? B.cikel.shraniNalogo : B.fiksne.shrani}
            </button>
            <button type="button" onClick={() => setOdprto(false)} className={`${gumb} bg-gray-200`}>
              {B.surovine.preklici}
            </button>
          </div>
        </section>
      )}

      {fiksne.length === 0 && <p className="text-xl text-gray-600">{tednov ? B.cikel.ni : B.fiksne.ni}</p>}
      {[...new Map(fiksne.map((f) => [(f.tedenCikla ?? 0) * 10 + f.danVTednu, f])).entries()].sort(([a], [b]) => a - b).map(([kljuc, prva]) => {
        const tega = fiksne.filter((f) => (f.tedenCikla ?? 0) * 10 + f.danVTednu === kljuc);
        const imeDneva = B.fiksne.dnevi[prva.danVTednu - 1];
        return (
          <div key={kljuc} className="flex flex-col gap-2">
            <h2 className="text-2xl font-bold first-letter:uppercase">
              {prva.tedenCikla ? `${B.cikel.tedenSt(prva.tedenCikla)} · ${imeDneva}` : imeDneva}
            </h2>
            <ul className="flex flex-col gap-2">
              {tega.map((f) => (
                <li
                  key={f.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-300 p-4 ${f.aktivna ? "" : "opacity-60"}`}
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="flex items-center gap-2 text-xl font-bold">
                      {f.receptId && <BookOpen size={20} className="text-green-900" />}
                      {f.receptIme ?? f.besedilo}
                      {!f.aktivna && <span className="text-base font-normal">({B.fiksne.vArhivu})</span>}
                    </span>
                    {f.kolicina && <span className="text-gray-700">{f.kolicina}</span>}
                    {f.opomba && <span className="italic text-gray-700">{f.opomba}</span>}
                  </div>
                  <button type="button" disabled={poteka} onClick={() => aktivnost(f.id, !f.aktivna)} className={`${gumb} bg-gray-200 disabled:opacity-40`}>
                    {f.aktivna ? <Archive size={20} /> : <RotateCcw size={20} />}
                    {f.aktivna ? B.fiksne.arhiviraj : B.fiksne.obnovi}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
