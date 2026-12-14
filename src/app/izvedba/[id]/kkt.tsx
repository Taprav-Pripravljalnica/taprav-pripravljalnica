"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useB } from "@/components/jezik";
import { opisMeje, zapisKkt } from "@/lib/kkt";
import type { MejaKkt } from "@/lib/podatki/tipi";
import { Dialog } from "./deli";
import type { Izvedba } from "./use-izvedba";

// Preverjanje (KKT) je samo napisano; zavestno ga potrdi glavni gumb (»Naprej« oz. »Začni delo«).
// Če ni v redu: »Ni OK« z opisom, ki se zapiše med odstopanja.

export interface Kkt {
  korakSt: number | null; // null = preverjanje pred začetkom
  kktSt: number;
  besedilo: string;
  meja: MejaKkt | null;
}

export function stanjeKkt(iz: Izvedba, k: Kkt) {
  const odstopanje = iz.stanje.odstopanja.find((o) => o.korakSt === k.korakSt && o.kktSt === k.kktSt);
  return { odstopanje, zapis: zapisKkt(k.besedilo, odstopanje?.vrednost ?? null, k.meja, !!odstopanje) };
}

export function KktVrstica({ iz, kkt }: { iz: Izvedba; kkt: Kkt }) {
  const B = useB();
  const [niOk, setNiOk] = useState(false);
  const { odstopanje, zapis } = stanjeKkt(iz, kkt);

  if (odstopanje)
    return (
      <div className="flex items-start gap-3 rounded-xl border-2 border-red-700 bg-red-50 px-4 py-3 text-xl text-red-950">
        <TriangleAlert size={30} className="mt-1 shrink-0 text-red-700" />
        <div className="flex min-w-0 flex-col break-words">
          <b>{zapis}</b>
          <span className="text-lg">
            {odstopanje.narobe} → {odstopanje.ukrep}
          </span>
        </div>
      </div>
    );

  return (
    <div className="flex items-center gap-2">
      <p className="min-w-0 flex-1 rounded-xl bg-gray-100 px-4 py-3 text-xl break-words">
        <b className="text-green-900">{B.izvedba.preveri}:</b> {kkt.besedilo}
        {kkt.meja && <span className="whitespace-nowrap text-gray-700"> ({opisMeje(kkt.meja)})</span>}
      </p>
      <button
        type="button"
        onClick={() => setNiOk(true)}
        aria-label={`${B.izvedba.niOk}: ${kkt.besedilo}`}
        className="min-h-14 shrink-0 rounded-xl border border-red-700 bg-white px-3 text-lg font-semibold text-red-800 active:bg-red-50"
      >
        {B.izvedba.niOk}
      </button>
      {niOk && (
        <NiOkDialog
          opis={zapis}
          zapri={() => setNiOk(false)}
          shrani={(narobe, ukrep) => {
            iz.dodaj({ vrsta: "odstopanje", korakSt: kkt.korakSt, kktSt: kkt.kktSt, vrednost: null, narobe, ukrep });
            setNiOk(false);
          }}
        />
      )}
    </div>
  );
}

function NiOkDialog({ opis, zapri, shrani }: { opis: string; zapri: () => void; shrani: (narobe: string, ukrep: string) => void }) {
  const B = useB();
  const [narobe, setNarobe] = useState("");
  const [ukrep, setUkrep] = useState("");
  const polje = "rounded-xl border border-gray-300 p-3 text-xl";
  return (
    <Dialog
      naslov={B.izvedba.niOk}
      zapri={zapri}
      gumb={
        <button
          type="button"
          disabled={!narobe.trim() || !ukrep.trim()}
          onClick={() => shrani(narobe.trim(), ukrep.trim())}
          className="min-h-14 flex-1 rounded-xl bg-red-700 px-6 text-xl font-bold text-white active:bg-red-800 disabled:opacity-40 md:flex-none"
        >
          {B.izvedba.zapisiOdstopanje}
        </button>
      }
    >
      <p className="text-xl font-semibold">{opis}</p>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.izvedba.kajNarobe}
        <textarea rows={2} maxLength={1000} value={narobe} onChange={(e) => setNarobe(e.target.value)} className={polje} />
      </label>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.izvedba.kajNarejeno}
        <textarea rows={2} maxLength={1000} value={ukrep} onChange={(e) => setUkrep(e.target.value)} className={polje} />
      </label>
    </Dialog>
  );
}
