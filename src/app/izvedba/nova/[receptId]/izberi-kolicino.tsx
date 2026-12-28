"use client";

import { useMemo, useState, useTransition } from "react";
import { Play } from "lucide-react";
import { useB } from "@/components/jezik";
import type { NarociloKolicine, Recept } from "@/lib/podatki/tipi";
import { fmt, preracunaj, privzetoNarocilo, type Narocilo } from "@/lib/preracun";
import { IzbiraKolicine } from "@/components/izbira-kolicine";
import { povzetekKolicine } from "@/lib/povzetek-kolicine";
import { SeSpodaj } from "@/components/se-spodaj";
import { zacniPripravo } from "../../akcije";

export function IzberiKolicino({
  recept,
  predlog,
  izvorPredloga,
  planNalogaId,
  opomba,
}: {
  recept: Recept;
  predlog: NarociloKolicine | null;
  izvorPredloga: "plan" | "privzeta" | "zadnja" | null;
  planNalogaId: string | null;
  opomba: string | null;
}) {
  const B = useB();
  // Količina, ki da 0 (npr. v receptu je zamenjana embalaža), ne velja: takrat se izbere na novo.
  const uporaben = predlog && preracunaj(recept, predlog).skupajG > 0 ? predlog : null;
  const izPlana = izvorPredloga === "plan" && !!uporaben;
  const [narocilo, setNarocilo] = useState<Narocilo>(() => uporaben ?? privzetoNarocilo(recept));
  const p = useMemo(() => preracunaj(recept, narocilo), [recept, narocilo]);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  return (
    <>
      {uporaben && izvorPredloga && (
        <p className="rounded-lg bg-green-100 px-3 py-2 text-base font-semibold text-green-950">
          {izvorPredloga === "plan" ? B.izvedba.predlogPlan : izvorPredloga === "privzeta" ? B.izvedba.predlogPrivzeta : B.izvedba.predlogZadnja}
        </p>
      )}
      {opomba && <p className="rounded-xl bg-amber-100 p-3 text-lg font-semibold text-amber-950">{opomba}</p>}
      {izPlana ? (
        <p className="rounded-3xl bg-gray-100 p-4 text-2xl font-bold">{povzetekKolicine(recept, narocilo, B.skatle)}</p>
      ) : (
        <>
          <IzbiraKolicine recept={recept} narocilo={narocilo} onChange={setNarocilo} preracun={p} />
          {/* Sestavine za izbrano količino: vidi se, kaj pomeni izbrana količina (kot na strani recepta). */}
          <section className="px-1 pt-2">
            <h2 className="text-xl font-bold">{B.recepti.sestavine}</h2>
            <ul className="divide-y divide-gray-200 text-lg">
              {p.sestavine.map((s, i) => (
                <li key={s.kljuc}>
                  {s.skupina && s.skupina !== p.sestavine[i - 1]?.skupina && (
                    <span className="block pt-1 text-sm font-bold text-gray-600">{s.skupina}</span>
                  )}
                  <span className="flex justify-between gap-3 py-1">
                    <span>{s.ime}</span>
                    <b className="tabular-nums">{s.manjka ? <span className="text-amber-900">{B.splosno.niKolicine}</span> : <>{fmt(s.g)} {s.enota === "kos" ? B.splosno.kos : "g"}</>}</b>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {!napaka && <SeSpodaj odmik={84} />}

      <div className="fixed inset-x-0 bottom-0 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {napaka && <p role="alert" className="mb-2 rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
        <button
          type="button"
          disabled={poteka || p.skupajG <= 0}
          onClick={() =>
            zacni(async () => {
              const r = await zacniPripravo(recept.id, narocilo, planNalogaId);
              if (r && !r.ok) setNapaka(r.napaka);
            })
          }
          className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-green-800 text-2xl font-bold text-white active:bg-green-900 disabled:opacity-40"
        >
          <Play size={30} /> {B.izvedba.zacniPripravo}
        </button>
      </div>
    </>
  );
}
