"use client";

import { useState } from "react";
import { Check, Coffee, Hourglass, Trash2, X } from "lucide-react";
import { useB } from "@/components/jezik";
import { casiPoFazah, formatCas } from "@/lib/izvedba";
import type { Skupno } from "./izvedba-zaslon";
import { NaCakanjeDialog } from "./pavza";
import { OdpisDialog } from "./odpis-dialog";

/** Velika vrstica s kljukico (dotik kjerkoli na vrstici). */
export function Kljukica({
  oznacena,
  onChange,
  children,
  velika = false,
}: {
  oznacena: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
  velika?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={oznacena}
      onClick={() => onChange(!oznacena)}
      className={`flex min-h-14 w-full items-center gap-4 rounded-xl border-2 px-4 py-3 text-left ${
        velika ? "text-2xl" : "text-xl"
      } ${oznacena ? "border-green-700 bg-green-50" : "border-gray-300 bg-white"}`}
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-4 ${
          oznacena ? "border-green-700 bg-green-700 text-white" : "border-gray-400"
        }`}
      >
        {oznacena && <Check size={28} strokeWidth={4} />}
      </span>
      <span className="flex-1">{children}</span>
    </button>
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

/** Gumbi, ki so vedno vidni: Pavza, Na čakanje, Odpis (+ glavni gumb; na telefonu v svoji vrstici). */
export function SpodnjaVrstica({ s, children }: { s: Skupno; children: React.ReactNode }) {
  const B = useB();
  const [dialog, setDialog] = useState<"cakanje" | "odpis" | null>(null);
  return (
    <>
      <footer className="flex flex-wrap gap-2 border-t border-gray-300 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => s.iz.dodaj({ vrsta: "pavza", tip: "pavza" })}
          className="flex min-h-14 flex-1 flex-col items-center justify-center rounded-2xl bg-gray-200 text-base font-semibold active:bg-gray-300 sm:w-24 sm:flex-none"
        >
          <Coffee size={28} /> {B.izvedba.pavza}
        </button>
        <button
          type="button"
          onClick={() => setDialog("cakanje")}
          className="flex min-h-14 flex-1 flex-col items-center justify-center rounded-2xl bg-gray-200 text-base font-semibold active:bg-gray-300 sm:w-24 sm:flex-none"
        >
          <Hourglass size={28} /> {B.izvedba.naCakanje}
        </button>
        <button
          type="button"
          onClick={() => setDialog("odpis")}
          className="flex min-h-14 flex-1 flex-col items-center justify-center rounded-2xl bg-gray-200 text-base font-semibold active:bg-gray-300 sm:w-24 sm:flex-none"
        >
          <Trash2 size={28} /> {B.izvedba.odpis}
        </button>
        {children}
      </footer>
      {dialog === "cakanje" && <NaCakanjeDialog s={s} zapri={() => setDialog(null)} />}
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
      onClick={onClick}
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
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 md:items-center" onClick={zapri}>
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
