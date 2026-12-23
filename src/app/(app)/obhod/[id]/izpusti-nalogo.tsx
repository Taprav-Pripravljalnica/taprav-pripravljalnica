"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import { Dialog } from "@/app/izvedba/[id]/deli";
import { izpustiNalogoAkcija } from "../akcije";

/** Predlog »Izpusti« za izdelavo po potrebi; gumb vpraša Da / Ne v oknu čez zaslon. */
export function IzpustiNalogo({ nalogaId, dan, ime }: { nalogaId: string; dan: string; ime: string }) {
  const B = useB();
  const router = useRouter();
  const [vprasanje, setVprasanje] = useState(false);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  const gumb = "flex min-h-14 flex-1 items-center justify-center rounded-xl px-4 text-lg font-bold";
  return (
    <span className="flex flex-col items-end gap-1">
      <button type="button" disabled={poteka} onClick={() => setVprasanje(true)} className={`${gumb} bg-gray-200 text-green-900 disabled:opacity-40`}>
        {B.fiksne.izpusti}
      </button>
      {napaka && <span className="rounded-lg bg-red-100 p-2 font-semibold text-red-900">{napaka}</span>}
      {vprasanje && (
        <Dialog naslov={ime} zapri={() => setVprasanje(false)}>
          <p className="text-xl font-semibold">{B.fiksne.izpustiVprasanje(dan)}</p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={poteka}
              onClick={() =>
                zacni(async () => {
                  const r = await izpustiNalogoAkcija(nalogaId);
                  setNapaka(r.ok ? null : r.napaka);
                  setVprasanje(false);
                  router.refresh();
                })
              }
              className={`${gumb} bg-green-800 text-white disabled:opacity-40`}
            >
              {B.plan.da}
            </button>
            <button type="button" onClick={() => setVprasanje(false)} className={`${gumb} bg-gray-200`}>
              {B.plan.ne}
            </button>
          </div>
        </Dialog>
      )}
    </span>
  );
}
