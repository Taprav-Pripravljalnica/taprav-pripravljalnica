"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useB } from "@/components/jezik";
import { aktivniKoraki, besediloKoraka, fmt, type Preracun } from "@/lib/preracun";
import { izpisKolicine } from "@/lib/seznam-surovin";
import type { Skupno } from "./izvedba-zaslon";
import { Dialog, GlavniGumb, Glava, SpodnjaVrstica } from "./deli";
import { useBudenZaslon } from "./use-izvedba";

// Zaslon 3: delo. Ista stran kot recept (sestavine, embalaža, postopek kot eno besedilo),
// brez korakov: zgoraj štoparica in »Prekliči izvedbo«, spodaj Premor, Odpis in Končaj.
export function ZaslonDelo(s: Skupno) {
  const B = useB();
  useBudenZaslon(true);
  const { iz, recept, preracun, pakiranja } = s;
  const [preklic, setPreklic] = useState(false);

  // postopek kot eno besedilo: vsi koraki, ki pri tej količini veljajo, skupaj
  const postopek = aktivniKoraki(recept, preracun)
    .filter((k) => k.velja)
    .map((k) =>
      besediloKoraka(k.besedilo, recept, preracun)
        .map((d) => d.vsebina)
        .join(""),
    )
    .join(" ");

  // število kosov izdelka (brez nalepk) za izračun količine na kos
  const kosiIzdelka = preracun.embalaza.filter((e) => !e.nalepka).reduce((v, e) => v + e.kosi, 0);
  const podatkiSestavine = (x: Preracun["sestavine"][number], i: number) => {
    if (x.manjka || x.g <= 0) return null;
    const deli: string[] = [];
    if (kosiIzdelka > 0) {
      const naKos = x.g / kosiIzdelka;
      deli.push(`${B.recepti.naKos}: ${fmt(naKos, naKos < 10 ? 2 : naKos < 100 ? 1 : 0)} ${x.enota === "kos" ? B.splosno.kos : "g"}`);
    }
    const surId = recept.sestavine[i]?.surovinaId;
    const pak = surId ? pakiranja?.[surId] : undefined;
    if (pak && pak.pakiranje > 0) deli.push(`${fmt(x.g / pak.pakiranje, 1)} × ${izpisKolicine(pak.pakiranje, pak.enota)}`);
    return deli.length ? deli.join(" · ") : null;
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Glava s={s} faza={B.recepti.faze.delo} />

      <main className="flex flex-1 flex-col gap-6 overflow-y-auto py-3 pr-7 pl-5 md:gap-8 md:px-10 md:py-6">
        {/* na vrhu, da ga opazi, kdor je med delom ugotovil, da dela ne rabi */}
        <button
          type="button"
          onClick={() => setPreklic(true)}
          className="flex min-h-14 shrink-0 items-center gap-2 self-start rounded-xl border border-gray-300 px-4 text-lg font-semibold text-red-800 active:bg-red-50"
        >
          <X size={22} /> {B.izvedba.preklici}
        </button>

        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-16">
          <div className="flex flex-col gap-6">
            {preracun.sestavine.length > 0 && (
              <section className="border-t border-gray-300 pt-3">
                <h2 className="mb-1 text-xl font-bold">{B.recepti.sestavine}</h2>
                <ul className="divide-y divide-gray-200">
                  {preracun.sestavine.map((x, i) => (
                    <li key={x.kljuc} className="flex items-center justify-between gap-4 py-0.5 text-xl">
                      <span className="min-w-0">
                        <span className="block break-words">{x.ime}</span>
                        {podatkiSestavine(x, i) && <span className="block text-base text-gray-600">{podatkiSestavine(x, i)}</span>}
                      </span>
                      <b className="shrink-0 text-2xl leading-none whitespace-nowrap tabular-nums">
                        {x.manjka ? (
                          <span className="mr-1 rounded bg-amber-100 px-2 py-0.5 text-base font-semibold text-amber-900">{B.splosno.nepopolno}</span>
                        ) : (
                          fmt(x.g)
                        )}
                        <span className="inline-block w-6 text-right text-lg font-normal">{x.enota === "kos" ? B.splosno.kos : "g"}</span>
                      </b>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {recept.embalaza.length > 0 && (
              <section className="border-t border-gray-300 pt-3">
                <h2 className="mb-1 text-xl font-bold">{B.recepti.embalaza}</h2>
                <ul className="divide-y divide-gray-200">
                  {preracun.embalaza.map((e) => (
                    <li key={e.kljuc} className="flex justify-between gap-4 py-2 text-lg">
                      <span>
                        {e.ime}<span className="text-gray-600">, {e.kupec}</span>
                      </span>
                      <b className="tabular-nums">{fmt(e.kosi)} {B.splosno.kos}</b>
                    </li>
                  ))}
                </ul>
                {preracun.neporabljenoG > 0 && (
                  <p className="mt-2 text-gray-600">{B.recepti.neporabljeno(fmt(preracun.neporabljenoG))}</p>
                )}
              </section>
            )}
          </div>

          <section className="border-t border-gray-300 pt-3">
            <h2 className="mb-1 text-xl font-bold">{B.recepti.koraki}</h2>
            <p className="text-lg leading-relaxed">{postopek}</p>
          </section>
        </div>
      </main>

      <SpodnjaVrstica s={s} vDelu>
        <GlavniGumb onClick={() => iz.dodaj({ vrsta: "zakljucek" })}>{B.izvedba.koncaj}</GlavniGumb>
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
