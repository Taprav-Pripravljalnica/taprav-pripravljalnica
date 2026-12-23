"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { useB } from "@/components/jezik";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { isci } from "@/lib/iskanje";

type Vrstica = { id: string; stevilka: number | null; ime: string; kategorija: string | null; aktiven: boolean };

/** Odprte skupine ostanejo odprte ob vrnitvi z recepta; spreminja se samo v brskalniku (onToggle). */
const odprte = new Set<string>();

/** Ključ skupine neaktivnih receptov (ne more se ujemati z imenom kategorije). */
const NEAKTIVNO = "\u0000neaktivno";

const mreza = "flex flex-col lg:grid lg:grid-cols-2 lg:gap-x-12 2xl:grid-cols-3";

function Kartica({ r, kategorija, vNeaktivnih = false }: { r: Vrstica; kategorija: boolean; vNeaktivnih?: boolean }) {
  const B = useB();
  const podnaslov = [kategorija ? r.kategorija : null, r.aktiven || vNeaktivnih ? null : B.recepti.neaktiven].filter(Boolean).join(", ");
  return (
    <Link
      href={`/recepti/${r.id}`}
      className="flex min-h-14 items-center gap-3 border-t border-gray-300 py-2 active:bg-gray-100"
    >
      <span className="w-8 shrink-0 text-right text-lg text-gray-600 tabular-nums">{r.stevilka}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-xl leading-tight break-words lg:text-lg">{r.ime}</span>
        {podnaslov && <span className="text-gray-600">{podnaslov}</span>}
      </span>
      <ChevronRight size={22} className="shrink-0 text-gray-400" aria-hidden />
    </Link>
  );
}

export function SeznamReceptov({ recepti, smeDodati }: { recepti: Vrstica[]; smeDodati: boolean }) {
  const B = useB();
  const [iskanje, setIskanje] = useState("");
  const iscemo = iskanje.trim() !== "";
  const zadetki = isci(recepti, iskanje, (r) => `${r.ime} ${r.kategorija ?? ""}`);

  const skupine = new Map<string, Vrstica[]>();
  if (!iscemo)
    for (const r of recepti) {
      const k = r.aktiven ? r.kategorija?.trim() || "" : NEAKTIVNO;
      skupine.set(k, [...(skupine.get(k) ?? []), r]);
    }
  // brez kategorije predzadnji, neaktivno zadnje
  const teza = (k: string) => (k === NEAKTIVNO ? 2 : k === "" ? 1 : 0);
  const urejene = [...skupine].sort(([a], [b]) => teza(a) - teza(b) || a.localeCompare(b, B.locale));

  return (
    <>
      {/* pod glavo, da polje ostane vidno med drsenjem */}
      <div className="sticky top-16 z-10 -mx-4 flex gap-2 bg-background px-4 py-2">
        <IskalnoPolje
          vrednost={iskanje}
          naSpremembo={(v) => {
            setIskanje(v);
            window.scrollTo(0, 0);
          }}
          besedilo={B.recepti.isci}
          className="flex-1"
        />
        {smeDodati && (
          <Link
            href="/recepti/nov"
            aria-label={B.urejevalnik.nov}
            title={B.urejevalnik.nov}
            className="flex min-h-14 min-w-14 shrink-0 items-center justify-center gap-2 rounded-xl bg-gray-200 text-lg font-bold lg:min-h-11 lg:px-4"
          >
            <Plus size={26} aria-hidden /> <span className="max-lg:hidden">{B.urejevalnik.nov}</span>
          </Link>
        )}
      </div>
      {zadetki.length === 0 && <p className="text-xl text-gray-600">{B.recepti.niZadetkov}</p>}
      {iscemo ? (
        <ul className={mreza}>
          {zadetki.map((r) => (
            <li key={r.id}>
              <Kartica r={r} kategorija />
            </li>
          ))}
        </ul>
      ) : (
        <div className="border-b border-gray-300">
          {urejene.map(([k, seznam]) => (
            <details
              key={k}
              open={odprte.has(k)}
              onToggle={(e) => {
                if (e.currentTarget.open) odprte.add(k);
                else odprte.delete(k);
              }}
              className="group border-t border-gray-300"
            >
              <summary className="flex min-h-16 cursor-pointer list-none items-center gap-2 text-xl font-bold [&::-webkit-details-marker]:hidden">
                <ChevronRight size={24} className="shrink-0 text-gray-500 transition-transform group-open:rotate-90" />
                <span className="flex-1">{k === NEAKTIVNO ? B.recepti.skupinaNeaktivno : k || B.recepti.ostalo}</span>
                <span className="text-lg font-normal text-gray-600">{seznam.length}</span>
              </summary>
              <ul className={`${mreza} pb-4 lg:pl-8`}>
                {seznam.map((r) => (
                  <li key={r.id}>
                    <Kartica r={r} kategorija={k === NEAKTIVNO} vNeaktivnih={k === NEAKTIVNO} />
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
