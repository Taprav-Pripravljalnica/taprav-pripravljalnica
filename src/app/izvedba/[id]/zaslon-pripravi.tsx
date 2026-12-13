"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { useB } from "@/components/jezik";
import { fmt } from "@/lib/preracun";
import type { Skupno } from "./izvedba-zaslon";
import { Dialog, GlavniGumb, Glava, Kljukica, SpodnjaVrstica } from "./deli";
import { KktVrstica, stanjeKkt, type Kkt } from "./kkt";
import { useBudenZaslon } from "./use-izvedba";

// Zaslon 2: priprava. Štoparica že teče; ko je vse obkljukano, se odklene »Začni delo«.
export function ZaslonPripravi(s: Skupno) {
  const B = useB();
  useBudenZaslon(true);
  const { recept, preracun, iz } = s;
  const [preklic, setPreklic] = useState(false);

  const embalaza = preracun.embalaza.filter((e) => e.kosi > 0);
  // »oznaka« = besedilo, ki se ob »Začni delo« shrani v izvedbo (sledljivost).
  const postavke: { kljuc: string; oznaka: string; vsebina: React.ReactNode }[] = [
    ...preracun.sestavine.map((x) => ({
      kljuc: `s:${x.kljuc}`,
      oznaka: `${x.ime} ${fmt(x.g)} g`,
      vsebina: (
        <span className="flex justify-between gap-3">
          <span>{x.ime}</span>
          <b className="tabular-nums">{fmt(x.g)} g</b>
        </span>
      ),
    })),
  ];
  const ostale: { naslov: string; kljuc: string; oznaka: string; vsebina: React.ReactNode; kkt?: Kkt }[] = [];
  if (recept.pripomocki.length)
    ostale.push({
      naslov: B.recepti.pripomocki,
      kljuc: "postaja",
      oznaka: `${B.izvedba.postajaPripravljena}: ${recept.pripomocki.join(", ")}`,
      vsebina: (
        <>
          <b>{B.izvedba.postajaPripravljena}</b>
          <span className="block text-lg text-gray-700">{recept.pripomocki.join(", ")}</span>
        </>
      ),
    });
  recept.kktPredZacetkom.forEach((k, i) => {
    const kkt: Kkt = { korakSt: null, kktSt: i, besedilo: k, meja: null };
    ostale.push({
      naslov: i === 0 ? B.recepti.kktPred : "",
      kljuc: `kkt:${i}`,
      oznaka: `KKT: ${stanjeKkt(iz, kkt).zapis}`,
      vsebina: k,
      kkt,
    });
  });
  const embalazaBesedilo = [
    ...embalaza.map((e) => `${fmt(e.kosi)} × ${e.ime}`),
    `${fmt(preracun.nalepke)} ${B.splosno.nalepk}`,
  ].join(", ");
  if (embalaza.length)
    ostale.push({
      naslov: B.recepti.embalaza,
      kljuc: "embalaza",
      oznaka: `${B.recepti.embalaza}: ${embalazaBesedilo}`,
      vsebina: <b>{embalazaBesedilo}</b>,
    });

  const vse = [...postavke, ...ostale];
  const obkljukano =
    postavke.every((p) => iz.kljukice[p.kljuc]) &&
    ostale.every((p) => (p.kkt ? stanjeKkt(iz, p.kkt).potrjena : iz.kljukice[p.kljuc]));

  function zacniDelo() {
    const prvi = s.koraki[0];
    const zacni = { vrsta: "zacni_delo" as const, kljukice: vse.map((p) => p.oznaka) };
    if (prvi) iz.dodaj(zacni, { vrsta: "zacni_korak", korakSt: prvi.korakSt, faza: prvi.faza });
    else iz.dodaj(zacni, { vrsta: "zakljucek" });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
            {p.kkt ? (
              <KktVrstica iz={iz} kkt={p.kkt} />
            ) : (
              <Kljukica oznacena={!!iz.kljukice[p.kljuc]} onChange={(v) => iz.nastaviKljukico(p.kljuc, v)}>
                {p.vsebina}
              </Kljukica>
            )}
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
          <div className="flex flex-row-reverse gap-2">
            <button
              type="button"
              onClick={() => iz.dodaj({ vrsta: "preklici" })}
              className="min-h-14 flex-1 rounded-xl bg-red-700 px-8 text-xl font-bold text-white md:flex-none"
            >
              {B.izvedba.da}
            </button>
            <button
              type="button"
              onClick={() => setPreklic(false)}
              className="min-h-14 flex-1 rounded-xl bg-gray-200 px-8 text-xl font-bold md:flex-none"
            >
              {B.izvedba.ne}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
