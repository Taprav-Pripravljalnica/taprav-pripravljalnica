"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useB } from "@/components/jezik";
import { jeVMejah, opisMeje, vrednostIzVnosa, zapisKkt } from "@/lib/kkt";
import type { MejaKkt } from "@/lib/podatki/tipi";
import { Dialog, Kljukica } from "./deli";
import type { Izvedba } from "./use-izvedba";

// KKT je vedno zavestna potrditev: kljukica, vpisana vrednost v mejah ali »Ni OK« z opisom.

export interface Kkt {
  korakSt: number | null; // null = KKT pred začetkom
  kktSt: number;
  besedilo: string;
  meja: MejaKkt | null;
}

const kljucKkt = (k: Kkt) => (k.korakSt === null ? `kkt:${k.kktSt}` : `k${k.korakSt}:kkt:${k.kktSt}`);

export function stanjeKkt(iz: Izvedba, k: Kkt) {
  const kljuc = kljucKkt(k);
  const vnos = iz.vrednosti[kljuc] ?? "";
  const odstopanje = iz.stanje.odstopanja.find((o) => o.korakSt === k.korakSt && o.kktSt === k.kktSt);
  const vrednost = odstopanje ? odstopanje.vrednost : k.meja ? vrednostIzVnosa(vnos) : null;
  const vMejah = !k.meja || (vrednost !== null && jeVMejah(vrednost, k.meja));
  return {
    kljuc,
    vnos,
    odstopanje,
    vrednost,
    vMejah,
    potrjena: !!odstopanje || (k.meja ? vMejah : !!iz.kljukice[kljuc]),
    zapis: zapisKkt(k.besedilo, vrednost, k.meja, !!odstopanje),
  };
}

/** Ena KKT z gumbom »Ni OK«. `brezKljukice`: potrdi jo glavni gumb (edina KKT v koraku). */
export function KktVrstica({ iz, kkt, brezKljukice = false }: { iz: Izvedba; kkt: Kkt; brezKljukice?: boolean }) {
  const B = useB();
  const [niOk, setNiOk] = useState(false);
  const { kljuc, vnos, odstopanje, vrednost, vMejah, zapis } = stanjeKkt(iz, kkt);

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

  const oznaka = (
    <>
      <span className="font-bold text-green-900">{B.recepti.kkt}:</span> {kkt.besedilo}
      {kkt.meja && <span className="whitespace-nowrap text-gray-700"> ({opisMeje(kkt.meja)})</span>}
    </>
  );
  const izven = !!kkt.meja && vrednost !== null && !vMejah;

  return (
    <div className="flex flex-wrap items-stretch gap-2">
      <div className="min-w-0 flex-1 basis-60">
        {kkt.meja ? (
          <div
            className={`flex flex-col gap-2 rounded-xl border-2 px-4 py-3 text-2xl ${
              izven ? "border-red-700 bg-red-50" : vrednost !== null ? "border-green-700 bg-green-50" : "border-gray-300"
            }`}
          >
            <span>{oznaka}</span>
            <div className="flex items-center gap-2">
              {/* Številčna tipkovnica na telefonu pogosto nima minusa (zamrzovalnik) */}
              <button
                type="button"
                aria-label={B.izvedba.kktPredznak}
                onClick={() => iz.nastaviVrednost(kljuc, vnos.startsWith("-") ? vnos.slice(1) : `-${vnos}`)}
                className="h-14 w-14 shrink-0 rounded-xl bg-gray-200 text-2xl font-bold active:bg-gray-300"
              >
                ±
              </button>
              <input
                inputMode="decimal"
                autoComplete="off"
                value={vnos}
                onChange={(e) => iz.nastaviVrednost(kljuc, e.target.value)}
                aria-label={kkt.besedilo}
                aria-invalid={izven}
                className={`h-14 w-32 min-w-0 rounded-xl border-2 bg-white px-3 text-2xl font-bold tabular-nums ${
                  izven ? "border-red-700 text-red-700" : "border-gray-400"
                }`}
              />
              <span className="font-semibold">{kkt.meja.enota}</span>
            </div>
            {izven && (
              <span role="alert" className="text-lg font-bold text-red-700">
                {B.izvedba.kktIzven}
              </span>
            )}
          </div>
        ) : brezKljukice ? (
          <p className="flex min-h-14 items-center rounded-xl bg-gray-100 px-4 py-3 text-2xl">
            <span>{oznaka}</span>
          </p>
        ) : (
          <Kljukica velika oznacena={!!iz.kljukice[kljuc]} onChange={(v) => iz.nastaviKljukico(kljuc, v)}>
            {oznaka}
          </Kljukica>
        )}
      </div>
      <button
        type="button"
        onClick={() => setNiOk(true)}
        aria-label={`${B.izvedba.niOk}: ${kkt.besedilo}`}
        className={`min-h-14 rounded-xl border-2 border-red-700 px-4 text-xl font-bold ${
          izven ? "bg-red-700 text-white" : "bg-white text-red-800 active:bg-red-50"
        }`}
      >
        {B.izvedba.niOk}
      </button>
      {niOk && (
        <NiOkDialog
          opis={zapis}
          zapri={() => setNiOk(false)}
          shrani={(narobe, ukrep) => {
            iz.dodaj({ vrsta: "odstopanje", korakSt: kkt.korakSt, kktSt: kkt.kktSt, vrednost, narobe, ukrep });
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
