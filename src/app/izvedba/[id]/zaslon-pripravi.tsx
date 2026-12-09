"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { B } from "@/lib/besedila";
import { fmt } from "@/lib/preracun";
import type { Skupno } from "./izvedba-zaslon";
import { Dialog, GlavniGumb, Glava, Kljukica, SpodnjaVrstica } from "./deli";
import { useBudenZaslon } from "./use-izvedba";

// Zaslon 2: priprava. Štoparica že teče; ko je vse obkljukano, se odklene »Začni delo«.
export function ZaslonPripravi(s: Skupno) {
  useBudenZaslon(true);
  const { recept, preracun, iz } = s;
  const [preklic, setPreklic] = useState(false);

  const embalaza = preracun.embalaza.filter((e) => e.kosi > 0);
  const postavke: { kljuc: string; vsebina: React.ReactNode }[] = [
    ...preracun.sestavine.map((x) => ({
      kljuc: `s:${x.kljuc}`,
      vsebina: (
        <span className="flex justify-between gap-3">
          <span>{x.ime}</span>
          <b className="tabular-nums">{fmt(x.g)} g</b>
        </span>
      ),
    })),
  ];
  const ostale: { naslov: string; kljuc: string; vsebina: React.ReactNode }[] = [];
  if (recept.pripomocki.length)
    ostale.push({
      naslov: B.recepti.pripomocki,
      kljuc: "postaja",
      vsebina: (
        <>
          <b>{B.izvedba.postajaPripravljena}</b>
          <span className="block text-lg text-gray-700">{recept.pripomocki.join(", ")}</span>
        </>
      ),
    });
  recept.kktPredZacetkom.forEach((k, i) =>
    ostale.push({ naslov: i === 0 ? B.recepti.kktPred : "", kljuc: `kkt:${i}`, vsebina: k }),
  );
  if (embalaza.length)
    ostale.push({
      naslov: B.recepti.embalaza,
      kljuc: "embalaza",
      vsebina: (
        <b>
          {[...embalaza.map((e) => `${fmt(e.kosi)} × ${e.ime}`), `${fmt(preracun.nalepke)} nalepk`].join(", ")}
        </b>
      ),
    });

  const vse = [...postavke, ...ostale];
  const obkljukano = vse.every((p) => iz.kljukice[p.kljuc]);

  function zacniDelo() {
    const prvi = s.koraki[0];
    if (prvi) iz.dodaj({ vrsta: "zacni_delo" }, { vrsta: "zacni_korak", korakSt: prvi.korakSt, faza: prvi.faza });
    else iz.dodaj({ vrsta: "zacni_delo" }, { vrsta: "zakljucek" });
  }

  return (
    <div className="flex h-dvh flex-col">
      <Glava s={s} faza={B.izvedba.priprava} />
      <main className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        <h2 className="text-2xl font-bold">
          {B.recepti.sestavine}{" "}
          <span className="text-lg font-normal text-gray-600">({fmt(preracun.skupajG / 1000, 2)} kg)</span>
        </h2>
        {postavke.map((p) => (
          <Kljukica key={p.kljuc} oznacena={!!iz.kljukice[p.kljuc]} onChange={(v) => iz.nastaviKljukico(p.kljuc, v)}>
            {p.vsebina}
          </Kljukica>
        ))}
        {ostale.map((p) => (
          <div key={p.kljuc} className="flex flex-col gap-2">
            {p.naslov && <h2 className="mt-3 text-2xl font-bold">{p.naslov}</h2>}
            <Kljukica oznacena={!!iz.kljukice[p.kljuc]} onChange={(v) => iz.nastaviKljukico(p.kljuc, v)}>
              {p.vsebina}
            </Kljukica>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setPreklic(true)}
          className="mt-6 min-h-14 self-center rounded-xl px-4 text-lg text-red-800 underline"
        >
          {B.izvedba.preklici}
        </button>
      </main>
      {!obkljukano && <p className="bg-gray-100 px-4 py-2 text-center text-lg">{B.izvedba.obkljukajVse}</p>}
      <SpodnjaVrstica s={s}>
        <GlavniGumb onClick={zacniDelo} disabled={!obkljukano}>
          <Play size={30} /> {B.izvedba.zacniDelo}
        </GlavniGumb>
      </SpodnjaVrstica>

      {preklic && (
        <Dialog naslov={B.izvedba.preklici} zapri={() => setPreklic(false)}>
          <p className="text-xl">{B.izvedba.preklicVprasanje}</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => iz.dodaj({ vrsta: "preklici" })}
              className="min-h-16 rounded-2xl bg-red-700 text-2xl font-bold text-white"
            >
              {B.izvedba.da}
            </button>
            <button
              type="button"
              onClick={() => setPreklic(false)}
              className="min-h-16 rounded-2xl bg-gray-200 text-2xl font-bold"
            >
              {B.izvedba.ne}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
