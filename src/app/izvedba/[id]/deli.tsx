"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Coffee, List, ListTodo, Pencil, Trash2, X } from "lucide-react";
import { useB, useJezik } from "@/components/jezik";
import { besediloKorakaAkcija } from "@/app/(app)/recepti/akcije";
import { casiPoFazah, formatCas } from "@/lib/izvedba";
import { brezDvojnikov, fmt } from "@/lib/preracun";
import { odziv } from "@/lib/alarm";
import type { Skupno } from "./izvedba-zaslon";
import { OdpisDialog } from "./odpis-dialog";

/** Sestavine z gramaturami in pripomočki, samo za branje. */
export function SeznamSestavin({ preracun, pripomocki, brezNaslova = false }: { preracun: Skupno["preracun"]; pripomocki: string[]; brezNaslova?: boolean }) {
  const B = useB();
  const orodje = brezDvojnikov(pripomocki);
  return (
    <>
      {preracun.sestavine.length > 0 && (
        <h2 className="text-xl font-bold">
          {!brezNaslova && B.recepti.sestavine} <span className="text-lg font-normal text-gray-600">({fmt(preracun.skupajG / 1000, 2)} kg)</span>
        </h2>
      )}
      {preracun.sestavine.length > 0 && (
        <ul className="shrink-0 divide-y divide-gray-200 rounded-xl border border-gray-300 bg-white px-3 text-lg">
          {preracun.sestavine.map((x) => (
            <li key={x.kljuc} className="flex justify-between gap-3 py-1">
              <span>{x.ime}</span>
              <b className="tabular-nums">{fmt(x.g)} {x.enota === "kos" ? B.splosno.kos : "g"}</b>
            </li>
          ))}
        </ul>
      )}
      {orodje.length > 0 && (
        <>
          <h2 className="text-xl font-bold">{B.recepti.pripomocki}</h2>
          <ul className="list-inside list-disc text-lg">
            {orodje.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** Glava: ime recepta, faza in štoparica (čas brez pavz). */
export function Glava({ s, faza, desno }: { s: Skupno; faza: string; desno?: React.ReactNode }) {
  const B = useB();
  const casi = casiPoFazah(s.iz.stanje, s.iz.zdaj);
  return (
    <header className="flex items-center justify-between gap-3 bg-green-900 px-4 py-2 text-white">
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-lg font-semibold">{s.recept.ime}</span>
        <span className="text-sm font-bold uppercase tracking-wide text-green-200">
          {faza}
          {desno}
        </span>
      </div>
      <span className="font-mono text-4xl font-bold tabular-nums" aria-label={B.splosno.stoparica}>
        {formatCas(casi.skupaj)}
      </span>
    </header>
  );
}

/** Odpis + glavni gumb (na telefonu v svoji vrstici); med delom še Sestavine in Premor. »Na čakanje« je samo v koraku. */
export function SpodnjaVrstica({ s, vDelu = false, children }: { s: Skupno; vDelu?: boolean; children: React.ReactNode }) {
  const B = useB();
  const router = useRouter();
  const [dialog, setDialog] = useState<"sestavine" | "odpis" | "uredi" | null>(null);
  const jezik = useJezik();
  // Urejanje je samo v slovenščini: prikazano besedilo je sicer prevod, shranilo bi se čez izvirnik.
  const urejanyKorak = vDelu && s.smeUrejati && jezik === "sl" ? s.koraki.find((k) => k.korakSt === s.iz.stanje.trenutniKorakSt) : undefined;
  return (
    <>
      <footer className="flex flex-wrap gap-2 border-t border-gray-300 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {vDelu && (
          <>
            <button
              type="button"
              onClick={() => setDialog("sestavine")}
              className="flex min-h-14 flex-1 flex-col items-center justify-center rounded-2xl bg-gray-200 text-base font-semibold active:bg-gray-300 sm:w-24 sm:flex-none"
            >
              <List size={28} /> {B.recepti.sestavine}
            </button>
          <button
            type="button"
            onClick={() => s.iz.dodaj({ vrsta: "pavza", tip: "pavza" })}
            className="flex min-h-14 flex-1 flex-col items-center justify-center rounded-2xl bg-gray-200 text-base font-semibold active:bg-gray-300 sm:w-24 sm:flex-none"
          >
            <Coffee size={28} /> {B.izvedba.pavza}
          </button>
          <button
            type="button"
            onClick={() => {
              s.iz.dodaj({ vrsta: "pavza", tip: "pavza" }); // čas se ustavi, naloga ostane v teku
              router.push("/");
            }}
            className="flex min-h-14 flex-1 flex-col items-center justify-center rounded-2xl bg-gray-200 text-base font-semibold active:bg-gray-300 sm:w-24 sm:flex-none"
          >
            <ListTodo size={28} /> {B.izvedba.prekini}
          </button>
          {urejanyKorak && (
            <button
              type="button"
              onClick={() => {
                s.iz.dodaj({ vrsta: "pavza", tip: "pavza" }); // med urejanjem se čas ne šteje
                setDialog("uredi");
              }}
              className="flex min-h-14 flex-1 flex-col items-center justify-center rounded-2xl bg-gray-200 text-base font-semibold active:bg-gray-300 sm:w-24 sm:flex-none"
            >
              <Pencil size={28} /> {B.izvedba.uredi}
            </button>
          )}
          </>
        )}
        <button
          type="button"
          onClick={() => setDialog("odpis")}
          className="flex min-h-14 flex-1 flex-col items-center justify-center rounded-2xl bg-gray-200 text-base font-semibold active:bg-gray-300 sm:w-24 sm:flex-none"
        >
          <Trash2 size={28} /> {B.izvedba.odpis}
        </button>
        {children}
      </footer>
      {dialog === "sestavine" && (
        <Dialog naslov={B.recepti.sestavine} zapri={() => setDialog(null)}>
          <SeznamSestavin preracun={s.preracun} pripomocki={s.recept.pripomocki} brezNaslova />
        </Dialog>
      )}
      {dialog === "uredi" && urejanyKorak && (
        <UrediKorak
          s={s}
          korak={urejanyKorak}
          zapri={() => {
            setDialog(null);
            s.iz.dodaj({ vrsta: "nadaljuj" });
          }}
        />
      )}
      {dialog === "odpis" && <OdpisDialog s={s} zapri={() => setDialog(null)} />}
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
      className="flex min-h-14 flex-1 basis-full items-center justify-center gap-2 rounded-2xl bg-green-800 sm:basis-0 px-3 text-2xl font-bold text-white active:bg-green-900 disabled:bg-gray-300 disabled:text-gray-600"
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
        className="flex max-h-[92dvh] w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-t-3xl bg-white p-4 md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-3xl font-bold">{naslov}</h2>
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

/** Popravek besedila trenutnega koraka med delom; premor teče, dokler je okno odprto. */
function UrediKorak({ s, korak, zapri }: { s: Skupno; korak: Skupno["koraki"][number]; zapri: () => void }) {
  const B = useB();
  const [besedilo, setBesedilo] = useState(korak.besedilo);
  const [napaka, setNapaka] = useState("");
  const [shranjujem, setShranjujem] = useState(false);
  async function shrani() {
    setShranjujem(true);
    setNapaka("");
    const r = await besediloKorakaAkcija(s.izvedba.receptId, korak.korakSt, korak.besedilo, besedilo).catch(() => null);
    setShranjujem(false);
    if (!r) return setNapaka(B.izvedba.urediNapaka);
    if (!r.ok) return setNapaka(r.napake.join(" "));
    s.popraviBesedilo(korak.korakSt, besedilo.trim());
    zapri();
  }
  return (
    <Dialog
      naslov={B.izvedba.urediKorak}
      zapri={zapri}
      gumb={
        <button
          type="button"
          disabled={shranjujem}
          onClick={shrani}
          className="min-h-14 rounded-xl bg-green-800 px-6 text-xl font-bold text-white active:bg-green-900 disabled:bg-gray-300"
        >
          {B.izvedba.shraniKorak}
        </button>
      }
    >
      <p className="text-gray-600">{B.izvedba.urediPojasnilo}</p>
      <textarea
        value={besedilo}
        onChange={(e) => setBesedilo(e.target.value)}
        rows={6}
        className="w-full rounded-xl border border-gray-300 p-3 text-xl"
      />
      {napaka && <p role="alert" className="font-semibold text-red-700">{napaka}</p>}
    </Dialog>
  );
}
