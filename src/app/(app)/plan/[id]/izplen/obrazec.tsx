"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { VnosIzplena } from "@/components/vnos-izplena";
import type { ReceptVsebina } from "@/lib/podatki/tipi";
import { preracunaj, type Narocilo } from "@/lib/preracun";
import { brezRusenja } from "@/lib/omrezje";
import { izplenIzVnosa, KLJUC_TEZE, type IzplenVnos } from "@/lib/izplen";
import { narejenoNalogo, popraviIzplenAkcija } from "../../../plan-akcije";

export function ObrazecIzplena({
  nalogaId,
  recept,
  narocilo,
  planiranoG,
  izplenKosi,
  izplenG,
  narejeno = false,
}: {
  nalogaId: string;
  recept: ReceptVsebina;
  narocilo: Narocilo;
  planiranoG: number;
  izplenKosi: Record<string, number> | null;
  izplenG: number | null;
  /** prvi vpis ob ✓ (»Narejeno brez aplikacije«), ne popravek */
  narejeno?: boolean;
}) {
  const B = useB();
  const router = useRouter();
  const preracun = useMemo(() => preracunaj(recept, narocilo), [recept, narocilo]);
  const imaEmbalazo = recept.embalaza.length > 0;
  // popravek začne pri zadnjem vpisanem izplenu; prvi vpis (»Narejeno«) je prazen
  const [vnos, setVnos] = useState<IzplenVnos>(() =>
    imaEmbalazo
      ? Object.fromEntries(preracun.embalaza.flatMap((e) => (izplenKosi?.[e.kljuc] === undefined ? [] : [[e.kljuc, String(izplenKosi[e.kljuc])]])))
      : izplenG === null ? {} : { [KLJUC_TEZE]: String(izplenG) },
  );
  const izplen = izplenIzVnosa(preracun.embalaza, vnos);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  return (
    <div className="flex flex-col gap-4">
      <VnosIzplena
        recept={recept}
        preracun={preracun}
        planiranoG={planiranoG}
        vnos={vnos}
        setVnos={setVnos}
      />
      {napaka && <p role="alert" className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      <SpodnjaVrstica>
        <button
          type="button"
          onClick={() => router.back()}
          className="min-h-16 rounded-2xl bg-gray-200 px-5 text-lg"
        >
          {B.splosno.preklici}
        </button>
        <button
          type="button"
          disabled={poteka || !izplen}
          onClick={() =>
            zacni(async () => {
              if (!izplen) return;
              const vnosZaStreznik = imaEmbalazo ? { izplenKosi: izplen.kosi } : { izplenG: izplen.teza };
              const r = await brezRusenja(() => (narejeno ? narejenoNalogo(nalogaId, vnosZaStreznik) : popraviIzplenAkcija(nalogaId, vnosZaStreznik)));
              if (!r) return setNapaka(B.splosno.brezPovezave);
              if (!r.ok) return setNapaka(r.napaka);
              router.back();
              router.refresh();
            })
          }
          className="min-h-16 flex-1 rounded-2xl bg-green-800 px-4 text-xl font-bold text-white disabled:opacity-40"
        >
          {narejeno ? B.plan.potrdiIzplen : B.plan.shraniIzplen}
        </button>
      </SpodnjaVrstica>
    </div>
  );
}
