"use client";

import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useB } from "@/components/jezik";
import { PoljeSkatle } from "@/components/polje-skatle";
import { izplenIzVnosa, izracunaj, jeRacun, KLJUC_TEZE, type IzplenVnos } from "@/lib/izplen";
import { imaStopnje, pakOd, sestavi, vnosOd, type Vnos } from "@/lib/pakiranje";
import type { ReceptVsebina } from "@/lib/podatki/tipi";
import { fmt, type Preracun } from "@/lib/preracun";

/** Polje za število ali majhen račun (17*5): pod njim je rezultat, gumb × je za telefon (številčna tipkovnica ga nima). */
function PoljeRacun({ oznaka, vrednost, onChange }: { oznaka: string; vrednost: string; onChange: (v: string) => void }) {
  const B = useB();
  const r = izracunaj(vrednost);
  const neveljavno = vrednost.trim() !== "" && r === null;
  const polje = useRef<HTMLInputElement>(null);
  const bezIzbire = useRef(false); // fokus po pritisku na × ne sme izbrati vsega (naslednja števka bi pobrisala vpis)
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-stretch gap-2">
        <input
          ref={polje}
          inputMode="decimal"
          aria-label={oznaka}
          aria-invalid={neveljavno}
          value={vrednost}
          onChange={(e) => onChange(e.target.value)}
          onFocus={(e) => (bezIzbire.current ? (bezIzbire.current = false) : e.target.select())}
          className={`h-14 w-32 min-w-0 rounded-xl border-2 text-center text-2xl font-bold ${neveljavno ? "border-red-700" : "border-gray-300"}`}
        />
        <button
          type="button"
          aria-label={`${oznaka}: ${B.izvedba.znakKrat}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onChange(`${vrednost}×`);
            bezIzbire.current = true;
            polje.current?.focus();
            bezIzbire.current = false;
          }}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gray-200 text-3xl font-bold active:bg-gray-300"
        >
          ×
        </button>
      </div>
      {neveljavno ? (
        <span className="text-lg font-semibold text-red-700">{B.izvedba.racunNeveljaven}</span>
      ) : (
        r !== null && jeRacun(vrednost) && <span className="text-xl font-bold text-gray-700">= {fmt(r, 1)}</span>
      )}
    </div>
  );
}

/** Vnos izplena (zaključek izvedbe, »Narejeno« in popravek po koncu): kosi po embalaži ali teža, pod njim kg in % plana. Začne prazen. */
export function VnosIzplena({
  recept,
  preracun,
  planiranoG,
  vnos,
  setVnos,
}: {
  recept: ReceptVsebina;
  preracun: Preracun;
  planiranoG: number;
  vnos: IzplenVnos;
  setVnos: Dispatch<SetStateAction<IzplenVnos>>;
}) {
  const B = useB();
  const imaEmbalazo = recept.embalaza.length > 0;
  // vnos po stopnjah (škatle, vrečke, kosi) za embalažo, ki jih ima; v `vnos` pride skupno število kosov
  const [vnosiPak, setVnosiPak] = useState<Record<string, Vnos>>(() =>
    Object.fromEntries(recept.embalaza.map((e) => [e.kljuc, vnosOd(izracunaj(vnos[e.kljuc] ?? "") ?? 0, pakOd(e))])),
  );
  const nastavi = (k: string, v: string) => setVnos((x) => ({ ...x, [k]: v }));
  const kosiOd = (k: string) => Math.floor(izracunaj(vnos[k] ?? "") ?? 0);
  const izplenG = imaEmbalazo
    ? preracun.embalaza.reduce((v, e) => v + kosiOd(e.kljuc) * e.vsebinaG, 0)
    : (izracunaj(vnos[KLJUC_TEZE] ?? "") ?? 0);
  const vpisano = izplenIzVnosa(preracun.embalaza, vnos) !== null;
  const pct = planiranoG > 0 ? (izplenG / planiranoG) * 100 : 0;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-bold">{B.izvedba.izplen}</h2>
      {imaEmbalazo ? (
        preracun.embalaza.map((e) => {
          const pak = pakOd(recept.embalaza.find((x) => x.kljuc === e.kljuc) ?? {});
          return (
            <div key={e.kljuc} className="flex flex-wrap items-start justify-between gap-2">
              <span className="text-lg font-semibold">
                {e.ime} <span className="block text-base font-normal text-gray-600">{B.izvedba.plan} {fmt(e.kosi)}</span>
              </span>
              {imaStopnje(pak) ? (
                <>
                  <PoljeSkatle
                    pak={pak}
                    stanje={e.kosi}
                    vnos={vnosiPak[e.kljuc]}
                    onChange={(n) => {
                      setVnosiPak((x) => ({ ...x, [e.kljuc]: n }));
                      nastavi(e.kljuc, sestavi(n, pak));
                    }}
                  />
                  {vnos[e.kljuc] ? <span className="w-full text-right text-lg text-gray-600">= {fmt(kosiOd(e.kljuc))}</span> : null}
                </>
              ) : (
                <PoljeRacun oznaka={e.ime} vrednost={vnos[e.kljuc] ?? ""} onChange={(v) => nastavi(e.kljuc, v)} />
              )}
            </div>
          );
        })
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-2">
          <span className="text-lg font-semibold">
            {B.izvedba.izplenTeza} <span className="block text-base font-normal text-gray-600">{B.izvedba.plan} {fmt(planiranoG)}</span>
          </span>
          <PoljeRacun oznaka={B.izvedba.izplenTeza} vrednost={vnos[KLJUC_TEZE] ?? ""} onChange={(v) => nastavi(KLJUC_TEZE, v)} />
        </div>
      )}
      <p className="flex flex-wrap items-baseline gap-x-3 font-bold">
        {vpisano ? (
          <>
            <span className="text-grami leading-tight">{fmt(izplenG / 1000, 2)} kg</span>
            <span className={`text-2xl ${pct < 95 ? "text-red-700" : "text-green-800"}`}>{fmt(pct, 1)} %</span>
          </>
        ) : (
          <span className="text-lg font-semibold text-gray-600">{B.izvedba.vpisiIzplen}</span>
        )}
        <span className="text-lg font-normal text-gray-600">
          {B.izvedba.plan} {fmt(planiranoG / 1000, 2)} kg
        </span>
      </p>
    </section>
  );
}
