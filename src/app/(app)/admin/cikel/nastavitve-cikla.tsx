"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import type { Cikel } from "@/lib/podatki/tipi";
import { shraniCikelAkcija } from "../../plan-akcije";

const polje = "h-10 w-24 rounded-xl border-2 border-gray-300 text-center text-xl font-bold";

export function NastavitveCikla({ cikel, trenutni }: { cikel: Cikel; trenutni: number }) {
  const B = useB();
  const router = useRouter();
  const [tednov, setTednov] = useState(String(cikel.tednov));
  const [teden, setTeden] = useState(String(trenutni));
  const [prosti, setProsti] = useState(() => new Set(cikel.prosti.map((x) => `${x.teden}-${x.dan}`)));
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  const stTednov = Math.min(52, Math.max(1, Number(tednov) || 1));

  const preklopi = (k: string) => {
    const novi = new Set(prosti);
    if (!novi.delete(k)) novi.add(k);
    setProsti(novi);
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border-2 border-green-900 p-4 lg:max-w-xl">
      <label className="flex items-center justify-between gap-3 text-lg font-semibold">
        {B.cikel.tednov}
        <input inputMode="numeric" value={tednov} onChange={(e) => setTednov(e.target.value)} className={polje} />
      </label>
      <label className="flex items-center justify-between gap-3 text-lg font-semibold">
        {B.cikel.trenutni}
        <input inputMode="numeric" value={teden} onChange={(e) => setTeden(e.target.value)} className={polje} />
      </label>
      <details>
        <summary className="min-h-10 cursor-pointer text-lg font-semibold">{B.cikel.prosti}</summary>
        {Array.from({ length: stTednov }, (_, i) => i + 1).map((t) => (
          <fieldset key={t} className="mt-2 flex flex-col gap-1">
            <legend className="font-semibold">{B.cikel.tedenSt(t)}</legend>
            <div className="grid grid-cols-7 gap-1">
              {B.fiksne.dnevi.map((ime, i) => {
                const k = `${t}-${i + 1}`;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-label={ime}
                    aria-pressed={prosti.has(k)}
                    onClick={() => preklopi(k)}
                    className={`min-h-10 rounded-lg font-bold ${prosti.has(k) ? "bg-green-800 text-white" : "bg-gray-200"}`}
                  >
                    {ime.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </details>
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      <button
        type="button"
        disabled={poteka}
        onClick={() =>
          zacni(async () => {
            const r = await shraniCikelAkcija({
              tednov,
              trenutni: teden,
              prosti: [...prosti].map((k) => {
                const [t, d] = k.split("-").map(Number);
                return { teden: t, dan: d };
              }),
            });
            setNapaka(r.ok ? null : r.napaka);
            router.refresh();
          })
        }
        className="min-h-10 rounded-xl bg-green-800 px-4 text-lg font-bold text-white disabled:opacity-40"
      >
        {B.cikel.shrani}
      </button>
    </div>
  );
}
