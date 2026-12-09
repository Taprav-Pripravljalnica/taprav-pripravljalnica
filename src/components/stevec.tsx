"use client";

import { Minus, Plus } from "lucide-react";
import { useB } from "./jezik";

/** Vnos števila z velikima gumboma − in + (deluje z rokavicami). */
export function Stevec({
  vrednost,
  onChange,
  korak = 1,
  min = 0,
  oznaka,
}: {
  vrednost: number;
  onChange: (v: number) => void;
  korak?: number;
  min?: number;
  oznaka: string;
}) {
  const B = useB();
  const nastavi = (v: number) => onChange(Math.max(min, Math.round(v * 1000) / 1000));
  return (
    <div className="flex items-stretch gap-2">
      <button
        type="button"
        onClick={() => nastavi(vrednost - korak)}
        aria-label={`${oznaka}: ${B.splosno.manj}`}
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gray-200 active:bg-gray-300"
      >
        <Minus size={28} />
      </button>
      <input
        type="number"
        inputMode="decimal"
        min={min}
        step={korak}
        aria-label={oznaka}
        value={Number.isFinite(vrednost) ? vrednost : ""}
        onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value.replace(",", ".")))}
        onFocus={(e) => e.target.select()}
        className="h-14 w-24 min-w-0 rounded-xl border-2 border-gray-400 text-center text-2xl font-bold"
      />
      <button
        type="button"
        onClick={() => nastavi(vrednost + korak)}
        aria-label={`${oznaka}: ${B.splosno.vec}`}
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gray-200 active:bg-gray-300"
      >
        <Plus size={28} />
      </button>
    </div>
  );
}
