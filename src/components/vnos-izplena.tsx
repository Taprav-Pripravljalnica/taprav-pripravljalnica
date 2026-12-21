"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { useB } from "@/components/jezik";
import { PoljeSkatle } from "@/components/polje-skatle";
import { Stevec } from "@/components/stevec";
import { imaStopnje, pakOd, sestavi, vnosOd, type Vnos } from "@/lib/pakiranje";
import type { ReceptVsebina } from "@/lib/podatki/tipi";
import { fmt, type Preracun } from "@/lib/preracun";

/** Vnos izplena (zaključek izvedbe in popravek po koncu): kosi po embalaži ali teža, pod njim kg in % plana. */
export function VnosIzplena({
  recept,
  preracun,
  planiranoG,
  kosi,
  setKosi,
  teza,
  setTeza,
}: {
  recept: ReceptVsebina;
  preracun: Preracun;
  planiranoG: number;
  kosi: Record<string, number>;
  setKosi: Dispatch<SetStateAction<Record<string, number>>>;
  teza: number;
  setTeza: Dispatch<SetStateAction<number>>;
}) {
  const B = useB();
  const imaEmbalazo = recept.embalaza.length > 0;
  // vnos po stopnjah (škatle, vrečke, kosi) za embalažo, ki jih ima; `kosi` ostane skupno število kosov
  const [vnosiPak, setVnosiPak] = useState<Record<string, Vnos>>(() =>
    Object.fromEntries(recept.embalaza.map((e) => [e.kljuc, vnosOd(kosi[e.kljuc] ?? 0, pakOd(e))])),
  );
  const izplenG = imaEmbalazo ? preracun.embalaza.reduce((v, e) => v + (kosi[e.kljuc] ?? 0) * e.vsebinaG, 0) : teza;
  const pct = planiranoG > 0 ? (izplenG / planiranoG) * 100 : 0;

  return (
    <section className="flex flex-col gap-3 rounded-xl border-2 border-green-900 p-4">
      <h2 className="text-2xl font-bold">{B.izvedba.izplen}</h2>
      {imaEmbalazo ? (
        preracun.embalaza.map((e) => {
          const pak = pakOd(recept.embalaza.find((x) => x.kljuc === e.kljuc) ?? {});
          return (
            <div key={e.kljuc} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-lg font-semibold">
                {e.ime} <span className="font-normal text-gray-600">· {B.izvedba.plan} {fmt(e.kosi)}</span>
              </span>
              {imaStopnje(pak) ? (
                <>
                  <PoljeSkatle
                    pak={pak}
                    stanje={e.kosi}
                    vnos={vnosiPak[e.kljuc]}
                    onChange={(n) => {
                      setVnosiPak((x) => ({ ...x, [e.kljuc]: n }));
                      const skupaj = Number(sestavi(n, pak) || 0);
                      setKosi((x) => ({ ...x, [e.kljuc]: Number.isFinite(skupaj) ? skupaj : 0 }));
                    }}
                  />
                  <span className="w-full text-right text-lg text-gray-600">= {fmt(kosi[e.kljuc] ?? 0)}</span>
                </>
              ) : (
                <Stevec
                  oznaka={e.ime}
                  vrednost={kosi[e.kljuc] ?? 0}
                  onChange={(v) => setKosi((x) => ({ ...x, [e.kljuc]: Math.floor(v) }))}
                />
              )}
            </div>
          );
        })
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-lg font-semibold">{B.izvedba.izplenTeza}</span>
          <Stevec oznaka={B.izvedba.izplenTeza} korak={100} vrednost={teza} onChange={setTeza} />
        </div>
      )}
      <p className="text-2xl font-bold">
        {fmt(izplenG / 1000, 2)} kg ·{" "}
        <span className={pct < 95 ? "text-red-700" : "text-green-800"}>{fmt(pct, 1)} %</span>
        <span className="ml-2 text-lg font-normal text-gray-600">
          ({B.izvedba.plan} {fmt(planiranoG / 1000, 2)} kg)
        </span>
      </p>
    </section>
  );
}
