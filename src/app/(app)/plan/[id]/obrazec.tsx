"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import type { Recept } from "@/lib/podatki/tipi";
import { preracunaj, type Narocilo } from "@/lib/preracun";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { IzbiraKolicine } from "@/components/izbira-kolicine";
import { spremeniKolicinoAkcija } from "../../plan-akcije";

export function ObrazecKolicine({ nalogaId, recept, zacetno }: { nalogaId: string; recept: Recept; zacetno: Narocilo }) {
  const B = useB();
  const router = useRouter();
  const [narocilo, setNarocilo] = useState(zacetno);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  const preracun = useMemo(() => preracunaj(recept, narocilo), [recept, narocilo]);

  return (
    <div className="flex flex-col gap-4">
      <IzbiraKolicine recept={recept} narocilo={narocilo} onChange={setNarocilo} preracun={preracun} />
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      <SpodnjaVrstica>
      <button
        type="button"
        disabled={poteka}
        onClick={() =>
          zacni(async () => {
            const r = await spremeniKolicinoAkcija(nalogaId, narocilo);
            if (!r.ok) return setNapaka(r.napaka);
            router.back();
            router.refresh();
          })
        }
        className="min-h-16 flex-1 rounded-2xl bg-green-800 text-2xl font-bold text-white disabled:opacity-40"
      >
        {B.zaloga.shraniKolicino}
      </button>
      </SpodnjaVrstica>
    </div>
  );
}
