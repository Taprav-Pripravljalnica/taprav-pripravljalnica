"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { useB } from "@/components/jezik";
import type { Nastavitve } from "@/lib/podatki/tipi";
import { shraniNastavitveAkcija } from "./akcije";

const polje = "h-10 w-40 rounded-xl border border-gray-300 px-3 text-lg";
const sv = (n: number) => String(n).replace(".", ",");

export function ObrazecNastavitev({ zacetne }: { zacetne: Nastavitve }) {
  const B = useB();
  const router = useRouter();
  const [urna, setUrna] = useState(sv(zacetne.urnaPostavkaEur));
  const [rezija, setRezija] = useState(sv(zacetne.rezijaPct));
  const [napaka, setNapaka] = useState<string | null>(null);
  const [shranjeno, setShranjeno] = useState(false);
  const [dni, setDni] = useState(sv(zacetne.opozoriloRokDni ?? 2));
  const [ure, setUre] = useState(sv(zacetne.maxUrNaDan ?? 6));
  const [poteka, zacni] = useTransition();
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.nastavitve.urna}
        <input inputMode="decimal" value={urna} onChange={(e) => { setUrna(e.target.value); setShranjeno(false); }} className={`${polje} font-normal`} />
      </label>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.nastavitve.rezija}
        <input inputMode="decimal" value={rezija} onChange={(e) => { setRezija(e.target.value); setShranjeno(false); }} className={`${polje} font-normal`} />
      </label>
      <p className="text-gray-700">{B.nastavitve.pojasnilo}</p>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.zaloga.dniPrej}
        <input inputMode="numeric" value={dni} onChange={(e) => { setDni(e.target.value); setShranjeno(false); }} className={`${polje} font-normal`} />
      </label>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.osnutek.maxUr}
        <input inputMode="decimal" value={ure} onChange={(e) => { setUre(e.target.value); setShranjeno(false); }} className={`${polje} font-normal`} />
      </label>
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      {shranjeno && (
        <p className="flex items-center gap-2 rounded-xl bg-green-100 p-3 text-lg font-semibold text-green-900">
          <CheckCircle2 size={24} /> {B.nastavitve.shranjeno}
        </p>
      )}
      <button
        type="button"
        disabled={poteka}
        onClick={() =>
          zacni(async () => {
            const r = await shraniNastavitveAkcija({ urnaPostavkaEur: urna, rezijaPct: rezija, opozoriloRokDni: dni, maxUrNaDan: ure });
            if (!r.ok) return setNapaka(r.napaka);
            setNapaka(null);
            setShranjeno(true);
            router.refresh();
          })
        }
        className="min-h-10 self-start rounded-xl bg-green-800 px-5 text-lg font-bold text-white disabled:opacity-40"
      >
        {B.nastavitve.shrani}
      </button>
    </div>
  );
}
