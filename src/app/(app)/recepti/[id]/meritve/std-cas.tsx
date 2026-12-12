"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import { stdCasKorakaAkcija } from "../../akcije";

const gumb = "flex min-h-10 items-center justify-center rounded-xl px-4 text-lg font-bold disabled:opacity-40";

/** Potrdi predlog (mediano) ali vpiši svojo vrednost. */
export function StdCas({ receptId, korakId, std, predlog }: { receptId: string; korakId: string; std: number | null; predlog: number | null }) {
  const B = useB();
  const router = useRouter();
  const [v, setV] = useState(String(std ?? "").replace(".", ","));
  const [napake, setNapake] = useState<string[]>([]);
  const [poteka, zacni] = useTransition();

  const shrani = (min: number) =>
    zacni(async () => {
      const r = await stdCasKorakaAkcija(receptId, korakId, min);
      setNapake(r.ok ? [] : r.napake);
      if (r.ok) router.refresh();
    });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        shrani(Number(v.replace(",", ".")));
      }}
      className="flex flex-wrap items-end gap-2"
    >
      <label className="flex flex-col text-base text-gray-700">
        {B.meritve.svoja}
        <input inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} className="h-10 w-32 rounded-xl border border-gray-300 bg-white px-3 text-lg" />
      </label>
      <button type="submit" disabled={poteka || !v.trim()} className={`${gumb} bg-gray-200`}>
        {B.urnik.shrani}
      </button>
      {predlog !== null && predlog !== std && (
        <button type="button" disabled={poteka} onClick={() => shrani(predlog)} className={`${gumb} bg-green-800 text-white`}>
          {B.meritve.potrdi(String(predlog).replace(".", ","))}
        </button>
      )}
      {napake.map((n) => (
        <p key={n} className="w-full rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{n}</p>
      ))}
    </form>
  );
}
