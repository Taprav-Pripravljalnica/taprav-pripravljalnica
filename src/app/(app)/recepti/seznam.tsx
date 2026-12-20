"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useB } from "@/components/jezik";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { isci } from "@/lib/iskanje";

type Vrstica = { id: string; stevilka: number | null; ime: string; kategorija: string | null; aktiven: boolean };

/** Odprte skupine ostanejo odprte ob vrnitvi z recepta; spreminja se samo v brskalniku (onToggle). */
const odprte = new Set<string>();

const mreza = "flex flex-col gap-3 lg:grid lg:grid-cols-2 2xl:grid-cols-3";

function Kartica({ r, kategorija }: { r: Vrstica; kategorija: boolean }) {
  const B = useB();
  const podnaslov = [kategorija ? r.kategorija : null, r.aktiven ? null : B.recepti.neaktiven].filter(Boolean).join(" · ");
  return (
    <Link
      href={`/recepti/${r.id}`}
      className="flex min-h-10 items-center gap-4 rounded-xl border border-gray-300 p-4 active:bg-green-50"
    >
      {r.stevilka !== null && (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-900 text-xl font-bold text-white">
          {r.stevilka}
        </span>
      )}
      <span className="flex flex-1 flex-col">
        <span className="text-xl font-bold">{r.ime}</span>
        {podnaslov && <span className="text-gray-600">{podnaslov}</span>}
      </span>
      <ChevronRight size={28} className="shrink-0 text-gray-500" />
    </Link>
  );
}

export function SeznamReceptov({ recepti }: { recepti: Vrstica[] }) {
  const B = useB();
  const [iskanje, setIskanje] = useState("");
  const iscemo = iskanje.trim() !== "";
  const zadetki = isci(recepti, iskanje, (r) => `${r.ime} ${r.kategorija ?? ""}`);

  const skupine = new Map<string, Vrstica[]>();
  if (!iscemo)
    for (const r of recepti) {
      const k = r.kategorija?.trim() || "";
      skupine.set(k, [...(skupine.get(k) ?? []), r]);
    }
  // brez kategorije zadnji
  const urejene = [...skupine].sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, B.locale)));

  return (
    <>
      {/* pod glavo, da polje ostane vidno med drsenjem */}
      <div className="sticky top-16 z-10 -mx-4 bg-background px-4 py-2">
        <IskalnoPolje
          vrednost={iskanje}
          naSpremembo={(v) => {
            setIskanje(v);
            window.scrollTo(0, 0);
          }}
          besedilo={B.recepti.isci}
        />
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
        <div className="flex flex-col gap-3">
          {urejene.map(([k, seznam]) => (
            <details
              key={k}
              open={odprte.has(k)}
              onToggle={(e) => {
                if (e.currentTarget.open) odprte.add(k);
                else odprte.delete(k);
              }}
              className="group rounded-xl border border-gray-300 px-4"
            >
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 text-xl font-bold [&::-webkit-details-marker]:hidden">
                <ChevronRight size={24} className="shrink-0 text-gray-500 transition-transform group-open:rotate-90" />
                <span className="flex-1">{k || B.recepti.ostalo}</span>
                <span className="text-lg font-normal text-gray-600">{seznam.length}</span>
              </summary>
              <ul className={`${mreza} pb-4`}>
                {seznam.map((r) => (
                  <li key={r.id}>
                    <Kartica r={r} kategorija={false} />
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
