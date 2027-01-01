"use client";

import { useState } from "react";
import { Coffee, Trash2, X } from "lucide-react";
import { useB } from "@/components/jezik";
import { casiPoFazah, formatCas } from "@/lib/izvedba";
import { fmt } from "@/lib/preracun";
import { odziv } from "@/lib/alarm";
import type { Skupno } from "./izvedba-zaslon";
import { OdpisDialog } from "./odpis-dialog";

/** Sestavine z gramaturami in pripomočki, samo za branje. */
export function SeznamSestavin({ preracun, brezNaslova = false }: { preracun: Skupno["preracun"]; brezNaslova?: boolean }) {
  const B = useB();
  return (
    <>
      {preracun.sestavine.length > 0 && (
        <section>
          <h2 className="mb-1 flex items-baseline justify-between text-xl font-bold">
            <span>{!brezNaslova && B.recepti.sestavine}</span>
            <span className="text-lg font-normal text-gray-600">{fmt(preracun.skupajG / 1000, 2)} kg</span>
          </h2>
          <ul className="divide-y divide-gray-300 border-y border-gray-300 text-lg">
            {preracun.sestavine.map((x) => (
              <li key={x.kljuc} className="flex items-baseline justify-between gap-3 py-0.5">
                <span className="min-w-0 break-words">{x.ime}</span>
                <b className="shrink-0 text-2xl leading-snug whitespace-nowrap tabular-nums">
                  {x.manjka ? (
                    <span className="text-lg text-amber-900">{B.splosno.niKolicine}</span>
                  ) : (
                    <>
                      {fmt(x.g)} <span className="inline-block w-6 text-right text-lg font-normal">{x.enota === "kos" ? B.splosno.kos : "g"}</span>
                    </>
                  )}
                </b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Glava: ime recepta in štoparica (čas brez pavz), pod njima faza ali napredek po korakih. */
export function Glava({ s, faza, napredek }: { s: Skupno; faza?: string; napredek?: { i: number; n: number } }) {
  const B = useB();
  const casi = casiPoFazah(s.iz.stanje, s.iz.zdaj);
  return (
    <header className="flex flex-col gap-2 px-5 pt-3 md:px-10 md:pt-5">
      <div className="flex items-baseline justify-between gap-3 text-lg text-gray-600">
        <span className="min-w-0 truncate">
          {faza && <b className="text-gray-900">{faza}, </b>}
          {s.recept.ime}
        </span>
        <span className="shrink-0 tabular-nums" aria-label={B.splosno.stoparica}>
          {formatCas(casi.skupaj)}
        </span>
      </div>
      {napredek && (
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: napredek.n }, (_, j) => (
            <span key={j} className={`h-1.5 flex-1 rounded-full ${j <= napredek.i ? "bg-green-800" : "bg-gray-300"}`} />
          ))}
        </div>
      )}
    </header>
  );
}

const GUMB_VRSTICE =
  "flex min-h-16 flex-auto flex-col items-center justify-center gap-0.5 rounded-2xl bg-gray-200 text-base active:bg-gray-300 sm:min-w-24 sm:flex-none sm:px-3";

/** Odpis + glavni gumb (na telefonu v svoji vrstici); med delom še Premor. */
export function SpodnjaVrstica({ s, vDelu = false, children }: { s: Skupno; vDelu?: boolean; children: React.ReactNode }) {
  const B = useB();
  const [odpis, setOdpis] = useState(false);
  return (
    <>
      <footer className="flex flex-wrap gap-2 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {vDelu && (
          <button
            type="button"
            onClick={() => s.iz.dodaj({ vrsta: "pavza", tip: "pavza" })}
            className={GUMB_VRSTICE}
          >
            <Coffee size={26} /> {B.izvedba.pavza}
          </button>
        )}
        <button
          type="button"
          onClick={() => setOdpis(true)}
          className={GUMB_VRSTICE}
        >
          <Trash2 size={26} /> {B.izvedba.odpis}
        </button>
        {children}
      </footer>
      {odpis && <OdpisDialog s={s} zapri={() => setOdpis(false)} />}
    </>
  );
}

export function GlavniGumb({
  onClick,
  disabled,
  children,
}: {
  onClick: (e: React.MouseEvent) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        odziv();
        onClick(e);
      }}
      disabled={disabled}
      className="flex min-h-16 flex-1 basis-full items-center justify-center gap-2 rounded-2xl bg-green-800 sm:basis-0 px-3 text-2xl font-bold text-white active:bg-green-900 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** Prekrivni dialog (spodaj na telefonu). */
export function Dialog({ naslov, zapri, gumb, children }: { naslov: string; zapri: () => void; gumb?: React.ReactNode; children: React.ReactNode }) {
  const B = useB();
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 md:items-center" onClick={zapri}>
      <div
        role="dialog"
        aria-label={naslov}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-t-3xl bg-white p-4 has-[[data-vrstica-okna]]:pb-0 md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold">{naslov}</h2>
          <button
            type="button"
            onClick={zapri}
            aria-label={B.izvedba.zapri}
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl active:bg-gray-100"
          >
            <X size={26} aria-hidden />
          </button>
        </div>
        {children}
        {gumb && (
          <div className="flex justify-end gap-2">
            <button type="button" onClick={zapri} className="min-h-14 rounded-xl bg-gray-200 px-4 text-lg font-semibold">
              {B.splosno.preklici}
            </button>
            {gumb}
          </div>
        )}
      </div>
    </div>
  );
}

