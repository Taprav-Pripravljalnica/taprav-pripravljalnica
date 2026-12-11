"use client";

import { useB } from "@/components/jezik";
import type { ReceptVsebina } from "@/lib/podatki/tipi";
import { fmt, ostanekKljuc, poPrioriteti, type Narocilo, type Preracun } from "@/lib/preracun";
import { Stevec } from "./stevec";

/** Izbira količine recepta (šarže, kg ali po embalaži in kupcu). */
export function IzbiraKolicine({
  recept,
  narocilo,
  onChange,
  preracun,
}: {
  recept: ReceptVsebina;
  narocilo: Narocilo;
  onChange: (n: Narocilo) => void;
  preracun: Preracun;
}) {
  const B = useB();
  const ostanek = ostanekKljuc(recept);
  const nacini = (["sarze", "kg", "embalaza"] as const).filter(
    (n) => n !== "embalaza" || recept.embalaza.length > 0,
  );

  function zamenjajNacin(nacin: Narocilo["nacin"]) {
    // Ob menjavi načina obdrži trenutno količino, da se nič ne izgubi.
    const kosi = Object.fromEntries(preracun.embalaza.map((e) => [e.kljuc, e.kosi]));
    onChange({
      nacin,
      sarze: Math.round(preracun.faktor * 100) / 100,
      kg: Math.round(preracun.skupajG / 100) / 10,
      kosi,
    });
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border-2 border-green-900 p-4">
      <h2 className="text-2xl font-bold">{B.recepti.kolicina}</h2>

      <div role="radiogroup" className="grid grid-cols-3 gap-2">
        {nacini.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={narocilo.nacin === n}
            onClick={() => zamenjajNacin(n)}
            className={`min-h-10 rounded-xl px-2 text-lg font-semibold ${
              narocilo.nacin === n ? "bg-green-900 text-white" : "bg-gray-200"
            }`}
          >
            {B.recepti.nacini[n]}
          </button>
        ))}
      </div>

      {narocilo.nacin === "sarze" && (
        <Vrstica oznaka={B.recepti.steviloSarz}>
          <Stevec
            oznaka={B.recepti.steviloSarz}
            korak={0.5}
            vrednost={narocilo.sarze ?? 0}
            onChange={(sarze) => onChange({ ...narocilo, sarze })}
          />
        </Vrstica>
      )}
      {narocilo.nacin === "kg" && (
        <Vrstica oznaka={B.recepti.skupajKg}>
          <Stevec
            oznaka={B.recepti.skupajKg}
            vrednost={narocilo.kg ?? 0}
            onChange={(kg) => onChange({ ...narocilo, kg })}
          />
        </Vrstica>
      )}

      {poPrioriteti(recept.embalaza).map((e) => {
        const izracun = preracun.embalaza.find((x) => x.kljuc === e.kljuc)!;
        const jeOstanek = narocilo.nacin !== "embalaza" && e.kljuc === ostanek;
        const oznaka = `${e.kupec}: ${e.ime}`;
        return (
          <Vrstica key={e.kljuc} oznaka={oznaka}>
            {jeOstanek ? (
              <span className="text-2xl font-bold">
                {fmt(izracun.kosi)} <span className="text-lg font-normal text-gray-600">({B.recepti.ostanek})</span>
              </span>
            ) : (
              <Stevec
                oznaka={oznaka}
                vrednost={narocilo.kosi[e.kljuc] ?? 0}
                onChange={(v) => onChange({ ...narocilo, kosi: { ...narocilo.kosi, [e.kljuc]: v } })}
              />
            )}
          </Vrstica>
        );
      })}

      <p className="text-2xl font-bold">
        {B.recepti.skupaj}: {fmt(preracun.skupajG / 1000, 2)} kg
        <span className="ml-2 text-lg font-normal text-gray-600">
          ({fmt(preracun.faktor, 2)} × {B.splosno.sarza})
        </span>
      </p>
      {preracun.premalo && (
        <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{B.recepti.premalo}</p>
      )}
    </div>
  );
}

function Vrstica({ oznaka, children }: { oznaka: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-lg font-semibold">{oznaka}</span>
      {children}
    </div>
  );
}
