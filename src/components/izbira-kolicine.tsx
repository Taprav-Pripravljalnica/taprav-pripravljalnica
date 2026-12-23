"use client";

import { useB } from "@/components/jezik";
import type { ReceptVsebina } from "@/lib/podatki/tipi";
import { pakOd, vOklepaju } from "@/lib/pakiranje";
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
  const nacini = (["embalaza", "sarze", "kg"] as const).filter(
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
    <div className="flex flex-col gap-2 rounded-3xl bg-gray-100 p-4">
      <div role="radiogroup" aria-label={B.recepti.kolicina} className="grid grid-cols-3 gap-2">
        {nacini.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={narocilo.nacin === n}
            onClick={() => zamenjajNacin(n)}
            className={`min-h-14 rounded-xl px-1 text-base font-semibold sm:text-lg ${
              narocilo.nacin === n ? "bg-green-800 text-white" : "bg-gray-200"
            }`}
          >
            {B.recepti.nacini[n]}
          </button>
        ))}
      </div>

      {narocilo.nacin === "sarze" && (
        <div className="self-center">
          <Stevec
            oznaka={B.recepti.steviloSarz}
            korak={0.5}
            vrednost={narocilo.sarze ?? 0}
            onChange={(sarze) => onChange({ ...narocilo, sarze })}
          />
        </div>
      )}
      {narocilo.nacin === "kg" && (
        <div className="self-center">
          <Stevec
            oznaka={B.recepti.skupajKg}
            vrednost={narocilo.kg ?? 0}
            onChange={(kg) => onChange({ ...narocilo, kg })}
          />
        </div>
      )}

      {poPrioriteti(recept.embalaza).map((e) => {
        const izracun = preracun.embalaza.find((x) => x.kljuc === e.kljuc)!;
        const jeOstanek = narocilo.nacin !== "embalaza" && e.kljuc === ostanek;
        const oznaka = `${e.kupec}: ${e.ime}`;
        const skatle = vOklepaju(izracun.kosi, pakOd(e), B.skatle).slice(2, -1);
        return (
          <Vrstica key={e.kljuc} oznaka={oznaka} dodatek={skatle && `= ${skatle}`}>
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

      <p className="border-t border-gray-300 pt-3 text-2xl font-bold">
        {B.recepti.skupaj} {fmt(preracun.skupajG / 1000, 2)} kg
        <span className="ml-2 text-lg font-normal text-gray-600">
          {fmt(preracun.faktor, 2)} × {B.splosno.sarza}
        </span>
      </p>
      {preracun.premalo && (
        <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{B.recepti.premalo}</p>
      )}
    </div>
  );
}

function Vrstica({ oznaka, dodatek, children }: { oznaka: string; dodatek?: string; children: React.ReactNode }) {
  return (
    // ozko: napis čez celo vrstico, števec pod njim desno (vsi števci v isti liniji)
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-gray-300 pt-2">
      <span className="min-w-0 flex-1 basis-48 text-lg font-semibold">
        {oznaka}
        {dodatek && <span className="block text-base font-normal text-gray-600">{dodatek}</span>}
      </span>
      <div className="ml-auto">{children}</div>
    </div>
  );
}
