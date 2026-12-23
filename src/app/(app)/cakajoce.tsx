"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, ChevronRight, Hourglass } from "lucide-react";
import { useB } from "@/components/jezik";
import { formatCas } from "@/lib/izvedba";
import type { Cakajoca } from "@/components/opozorilnik";

/** Ura strežnika, ki teče vsako sekundo (ura naprave je lahko napačna). */
export function useZdaj(casStreznika: number) {
  const [zamik] = useState(() => casStreznika - Date.now());
  const [zdaj, setZdaj] = useState(() => Date.now() + zamik);
  useEffect(() => {
    const t = setInterval(() => setZdaj(Date.now() + zamik), 1000);
    return () => clearInterval(t);
  }, [zamik]);
  return zdaj;
}

/** Naloge na čakanju z odštevanjem; potekle so na vrhu in rdeče. */
export function Cakajoce({ cakajoce, casStreznika }: { cakajoce: Cakajoca[]; casStreznika: number }) {
  const B = useB();
  const zdaj = useZdaj(casStreznika);

  const urejene = [...cakajoce].sort((a, b) => a.do - b.do);
  return (
    <ul className="flex flex-col gap-3">
      {urejene.map((c) => {
        const preostalo = c.do - zdaj;
        const poteklo = preostalo <= 0;
        return (
          <li key={c.izvedbaId}>
            <Link
              href={`/izvedba/${c.izvedbaId}`}
              className={`flex min-h-14 items-center gap-4 rounded-3xl p-4 lg:px-5 lg:py-2 ${
                poteklo ? "animate-pulse bg-red-600 text-white" : "bg-green-100"
              }`}
            >
              {poteklo ? <BellRing size={32} /> : <Hourglass size={32} className="text-green-800" />}
              <span className="flex flex-1 flex-col lg:flex-row lg:flex-wrap lg:items-baseline lg:gap-x-4">
                <span className="text-xl font-bold lg:text-lg">{c.ime}</span>
                <span className="text-base">{B.izvedba.cakaSe(c.razlog)}</span>
                <span className="font-mono text-2xl font-bold tabular-nums">
                  {poteklo ? B.izvedba.cakanjeKoncano : formatCas(preostalo)}
                </span>
              </span>
              <ChevronRight size={28} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
