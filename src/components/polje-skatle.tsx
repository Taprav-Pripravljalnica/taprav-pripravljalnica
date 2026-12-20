"use client";

import { useB } from "@/components/jezik";
import { razdeli } from "@/lib/pakiranje";

/** Vnos »škatle + posamezno« (dve polji); skupno število sestavi `sestavi` iz pakiranje.ts. */
export function PoljeSkatle({
  vSkatli,
  stanje,
  skatle,
  ostanek,
  onChange,
}: {
  vSkatli: number;
  stanje: number;
  skatle: string;
  ostanek: string;
  onChange: (skatle: string, ostanek: string) => void;
}) {
  const B = useB();
  const { skatel, ostanek: ost } = razdeli(stanje, vSkatli);
  const polje = "h-14 w-full min-w-0 rounded-xl border-2 border-gray-300 text-center text-2xl font-bold";
  return (
    <span className="flex w-full max-w-72 gap-2">
      <span className="flex min-w-0 flex-1 flex-col text-base text-gray-700">
        {B.skatle.napis}
        <input inputMode="numeric" enterKeyHint="next" value={skatle} placeholder={String(skatel)} onChange={(e) => onChange(e.target.value, ostanek)} className={polje} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col text-base text-gray-700">
        {B.skatle.posamezno}
        <input inputMode="numeric" enterKeyHint="next" value={ostanek} placeholder={String(ost)} onChange={(e) => onChange(skatle, e.target.value)} className={polje} />
      </span>
    </span>
  );
}
