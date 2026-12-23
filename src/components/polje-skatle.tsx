"use client";

import { useB } from "@/components/jezik";
import { razdeli, type Pak, type Vnos } from "@/lib/pakiranje";

/** Vnos po stopnjah »škatle + vrečke + kosi« (polja so samo za stopnje, ki jih izdelek ima); skupno število sestavi `sestavi` iz pakiranje.ts. */
export function PoljeSkatle({
  pak,
  stanje,
  vnos,
  onChange,
}: {
  pak: Pak;
  stanje: number;
  vnos: Vnos;
  onChange: (vnos: Vnos) => void;
}) {
  const B = useB();
  const { skatel, vrecek, ostanek } = razdeli(stanje, pak);
  // Ko je nekaj vpisano, prazna polja štejejo 0: namig iz zaloge ali plana bi bil videti kot vpisan.
  const vpisano = Object.values(vnos).some((v) => v !== "");
  const polje = "h-14 w-full min-w-0 rounded-xl border border-gray-300 text-center text-2xl font-bold";
  const stopnja = (oznaka: string, kljuc: keyof Vnos, namig: number) => (
    <span className="flex min-w-0 flex-1 flex-col text-base text-gray-600">
      {oznaka}
      <input
        inputMode="numeric"
        enterKeyHint="next"
        value={vnos[kljuc]}
        placeholder={vpisano ? "0" : String(namig)}
        onChange={(e) => onChange({ ...vnos, [kljuc]: e.target.value })}
        className={polje}
      />
    </span>
  );
  return (
    <span className="flex w-full max-w-96 gap-2">
      {pak.vSkatli ? stopnja(B.skatle.napis, "skatle", skatel) : null}
      {pak.vVrecki ? stopnja(B.skatle.napisVrecke, "vrecke", vrecek) : null}
      {stopnja(pak.vVrecki ? B.skatle.kosi : B.skatle.posamezno, "ostanek", ostanek)}
    </span>
  );
}
