"use client";

import { Coffee, Play } from "lucide-react";
import { B } from "@/lib/besedila";
import { formatCas, type VrstaPavze } from "@/lib/izvedba";
import type { useIzvedba } from "./use-izvedba";
import type { Skupno } from "./izvedba-zaslon";
import { Dialog } from "./deli";

const VRSTE: VrstaPavze[] = ["malica", "pavza", "drugo"];

export function IzbiraPavze({ s, zapri }: { s: Skupno; zapri: () => void }) {
  return (
    <Dialog naslov={B.izvedba.izberiPavzo} zapri={zapri}>
      <div className="grid gap-3">
        {VRSTE.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => {
              s.iz.dodaj({ vrsta: "pavza", tip: v });
              zapri();
            }}
            className="flex min-h-16 items-center gap-3 rounded-2xl bg-amber-100 px-5 text-2xl font-bold text-amber-950 active:bg-amber-200"
          >
            <Coffee size={30} /> {B.izvedba.vrstePavze[v]}
          </button>
        ))}
      </div>
    </Dialog>
  );
}

/** Med pavzo: čez cel zaslon, en velik gumb za nadaljevanje. */
export function PavzaPrekrivalo({ iz }: { iz: ReturnType<typeof useIzvedba> }) {
  const p = iz.stanje.vPavzi!;
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-amber-100 p-6 text-center">
      <Coffee size={80} className="text-amber-800" />
      <h1 className="text-4xl font-bold text-amber-950">
        {B.izvedba.vPavzi}: {B.izvedba.vrstePavze[p.vrsta]}
      </h1>
      <p className="font-mono text-6xl font-bold tabular-nums text-amber-950">{formatCas(iz.zdaj - p.zacetek)}</p>
      <button
        type="button"
        onClick={() => iz.dodaj({ vrsta: "nadaljuj" })}
        className="flex min-h-20 w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-green-800 text-3xl font-bold text-white active:bg-green-900"
      >
        <Play size={36} /> {B.izvedba.nadaljuj}
      </button>
    </div>
  );
}
