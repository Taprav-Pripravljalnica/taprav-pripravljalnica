"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { useB } from "@/components/jezik";
import { isci } from "@/lib/iskanje";

type Vrstica = { id: string; stevilka: number | null; ime: string; kategorija: string | null; aktiven: boolean };

export function SeznamReceptov({ recepti }: { recepti: Vrstica[] }) {
  const B = useB();
  const [iskanje, setIskanje] = useState("");
  const zadetki = isci(recepti, iskanje, (r) => `${r.ime} ${r.kategorija ?? ""}`);

  return (
    <>
      {/* pod glavo, da polje ostane vidno med drsenjem */}
      <div className="sticky top-16 z-10 -mx-4 bg-background px-4 py-2">
        <div className="relative">
          <Search size={22} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gray-500" aria-hidden />
          <input
            type="search"
            enterKeyHint="search"
            data-iskanje
            value={iskanje}
            onChange={(e) => {
              setIskanje(e.target.value);
              window.scrollTo(0, 0);
            }}
            // »Išči« na tipkovnici jo zapre
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            aria-label={B.recepti.isci}
            placeholder={B.recepti.isci}
            className="min-h-14 w-full rounded-xl border border-gray-300 pr-3 pl-11 text-xl"
          />
        </div>
      </div>
      {zadetki.length === 0 && <p className="text-xl text-gray-600">{B.recepti.niZadetkov}</p>}
      <ul className="flex flex-col gap-3">
        {zadetki.map((r) => (
          <li key={r.id}>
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
                <span className="text-gray-600">
                  {r.kategorija}
                  {!r.aktiven && ` · ${B.recepti.neaktiven}`}
                </span>
              </span>
              <ChevronRight size={28} className="shrink-0 text-gray-500" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
