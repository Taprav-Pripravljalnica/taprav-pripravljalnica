"use client";

import { useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { useB } from "@/components/jezik";
import { SeSpodaj } from "@/components/se-spodaj";
import { pakOd, vOklepaju } from "@/lib/pakiranje";
import { embalazaKoraka, fmt, sestavineKoraka } from "@/lib/preracun";
import type { Skupno } from "./izvedba-zaslon";
import { Dialog, GlavniGumb, Glava, Pripomocki, SeznamSestavin, SpodnjaVrstica } from "./deli";
import { KktVrstica, stanjeKkt, type Kkt } from "./kkt";
import { useBudenZaslon } from "./use-izvedba";

// Zaslon 2: priprava. Štoparica že teče; vse je samo za branje, »Naprej« zapiše, kaj je bilo prikazano.
export function ZaslonPripravi(s: Skupno) {
  const B = useB();
  useBudenZaslon(true);
  const { recept, preracun, iz } = s;
  const [preklic, setPreklic] = useState(false);

  // Pri pripravi samo sestavine »pred začetkom«; ostale se vzamejo pri svojem koraku.
  const zacetneSestavine = sestavineKoraka(recept, preracun, null);
  const zacetne = { ...preracun, sestavine: zacetneSestavine, skupajG: zacetneSestavine.reduce((a, x) => a + (x.enota === "kos" ? 0 : x.g), 0) };
  const embalaza = embalazaKoraka(recept, preracun, null).filter((e) => e.kosi > 0);
  // Sledljivost: v zapis gre vsa embalaža, na zaslonu priprave pa samo tista brez koraka.
  const vsaEmbalaza = preracun.embalaza.filter((e) => e.kosi > 0);
  const embalazaBesedilo = embalaza
    .map((e) => `${fmt(e.kosi)}${vOklepaju(e.kosi, pakOd(recept.embalaza.find((x) => x.kljuc === e.kljuc) ?? {}), B.skatle)} × ${e.ime}`)
    .join(", ");
  const kktPred: Kkt[] = recept.kktPredZacetkom.map((besedilo, kktSt) => ({ korakSt: null, kktSt, besedilo, meja: null }));

  function zacniDelo() {
    const prvi = s.koraki[0];
    // Sledljivost: v izvedbo se zapiše, kaj je bilo prikazano ob začetku dela.
    const zacni = {
      vrsta: "zacni_delo" as const,
      kljukice: [
        ...preracun.sestavine.map((x) => `${x.ime} ${x.manjka ? B.splosno.niKolicine : `${fmt(x.g)} ${x.enota === "kos" ? B.splosno.kos : "g"}`}`),
        ...(recept.pripomocki.length ? [`${B.recepti.pripomocki}: ${recept.pripomocki.join(", ")}`] : []),
        ...kktPred.map((k) => `KKT: ${stanjeKkt(iz, k).zapis}`),
        ...(vsaEmbalaza.length
          ? [`${B.recepti.embalaza}: ${vsaEmbalaza.map((e) => `${fmt(e.kosi)} × ${e.ime}`).join(", ")}`]
          : []),
      ],
    };
    if (prvi) iz.dodaj(zacni, { vrsta: "zacni_korak", korakSt: prvi.korakSt, faza: prvi.faza });
    else iz.dodaj(zacni, { vrsta: "zakljucek" });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Glava s={s} faza={B.izvedba.priprava} />
      <main className="flex flex-1 flex-col gap-4 overflow-y-auto py-3 pr-7 pl-5 md:px-10">
        {/* na vrhu, da ga opazi, kdor je odprl napačen recept */}
        <button
          type="button"
          onClick={() => setPreklic(true)}
          className="flex min-h-14 shrink-0 items-center gap-2 self-start rounded-xl border border-gray-300 px-4 text-lg font-semibold text-red-800 active:bg-red-50"
        >
          <X size={22} /> {B.izvedba.preklici}
        </button>
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-16">
          <div className="flex flex-col gap-4 empty:hidden">
            <SeznamSestavin preracun={zacetne} pripomocki={[]} />
          </div>
          <div className="flex flex-col gap-4">
            <Pripomocki pripomocki={recept.pripomocki} />
            {embalaza.length > 0 && (
              <section>
                <h2 className="text-xl font-bold">{B.recepti.embalaza}</h2>
                <p className="text-lg">{embalazaBesedilo}</p>
              </section>
            )}
            {kktPred.map((k) => (
              <KktVrstica key={k.kktSt} iz={iz} kkt={k} />
            ))}
          </div>
        </div>
        <SeSpodaj />
      </main>
      <SpodnjaVrstica s={s}>
        <GlavniGumb onClick={zacniDelo}>
          {B.izvedba.naprej} <ChevronRight size={32} />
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
