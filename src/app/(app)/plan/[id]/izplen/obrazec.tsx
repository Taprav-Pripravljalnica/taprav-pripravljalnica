"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { VnosIzplena } from "@/components/vnos-izplena";
import type { ReceptVsebina } from "@/lib/podatki/tipi";
import { preracunaj, type Narocilo } from "@/lib/preracun";
import { brezRusenja } from "@/lib/omrezje";
import { popraviIzplenAkcija } from "../../../plan-akcije";

export function ObrazecIzplena({
  nalogaId,
  recept,
  narocilo,
  planiranoG,
  izplenKosi,
  izplenG,
}: {
  nalogaId: string;
  recept: ReceptVsebina;
  narocilo: Narocilo;
  planiranoG: number;
  izplenKosi: Record<string, number> | null;
  izplenG: number | null;
}) {
  const B = useB();
  const router = useRouter();
  const preracun = useMemo(() => preracunaj(recept, narocilo), [recept, narocilo]);
  const imaEmbalazo = recept.embalaza.length > 0;
  // začne pri zadnjem vpisanem izplenu, ne pri planu
  const [kosi, setKosi] = useState<Record<string, number>>(() =>
    Object.fromEntries(preracun.embalaza.map((e) => [e.kljuc, izplenKosi?.[e.kljuc] ?? 0])),
  );
  const [teza, setTeza] = useState(izplenG ?? preracun.skupajG);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  return (
    <div className="flex flex-col gap-4">
      <VnosIzplena
        recept={recept}
        preracun={preracun}
        planiranoG={planiranoG}
        kosi={kosi}
        setKosi={setKosi}
        teza={teza}
        setTeza={setTeza}
      />
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      <SpodnjaVrstica>
        <button
          type="button"
          disabled={poteka}
          onClick={() =>
            zacni(async () => {
              const r = await brezRusenja(() => popraviIzplenAkcija(nalogaId, imaEmbalazo ? { izplenKosi: kosi } : { izplenG: teza }));
              if (!r) return setNapaka(B.splosno.brezPovezave);
              if (!r.ok) return setNapaka(r.napaka);
              router.back();
              router.refresh();
            })
          }
          className="min-h-14 flex-1 rounded-2xl bg-green-800 text-2xl font-bold text-white disabled:opacity-40"
        >
          {B.plan.shraniIzplen}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="min-h-14 rounded-2xl bg-gray-200 px-6 text-2xl font-bold"
        >
          {B.splosno.preklici}
        </button>
      </SpodnjaVrstica>
    </div>
  );
}
