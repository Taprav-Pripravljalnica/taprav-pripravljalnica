"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellRing, Hourglass, Play } from "lucide-react";
import { useB } from "@/components/jezik";
import { formatCas } from "@/lib/izvedba";
import type { Cakajoca } from "@/components/opozorilnik";
import { useZdaj } from "./cakajoce";

const cip = "flex min-h-14 min-w-[40%] flex-1 items-center gap-2 rounded-xl border-2 px-4 text-lg font-semibold";

/**
 * Kot »Zdaj predvaja« v Spotifyju: odprti recepti nad spodnjo vrstico na vsakem zaslonu,
 * en dotik nazaj v recept. Na računalniku jih kaže okvir »V teku« na planu.
 */
export function TrakVTeku({
  delo,
  cakajoce,
  casStreznika,
}: {
  delo: { izvedbaId: string; ime: string }[];
  cakajoce: Cakajoca[];
  casStreznika: number;
}) {
  const B = useB();
  const zdaj = useZdaj(casStreznika);
  const pot = usePathname();
  // na planu je na vrhu »V teku« z gumbom »Nadaljuj«
  if (pot === "/" || (!delo.length && !cakajoce.length)) return null;

  return (
    <>
      {/* prostor, da trak ne prekrije konca strani */}
      <div className="h-16 shrink-0 lg:hidden" aria-hidden />
      <nav
        data-trak-v-teku
        aria-label={B.plan.vTeku}
        className="fixed inset-x-3 bottom-[calc(var(--visina-menija)+0.5rem)] z-20 flex gap-2 overflow-x-auto lg:hidden"
      >
        {delo.map((d) => (
          <Link key={d.izvedbaId} href={`/izvedba/${d.izvedbaId}`} className={`${cip} border-green-800 bg-green-50 text-green-900`}>
            <Play size={24} className="shrink-0" aria-hidden />
            <span className="truncate">{d.ime}</span>
          </Link>
        ))}
        {cakajoce.map((c) => {
          const preostalo = c.do - zdaj;
          const poteklo = preostalo <= 0;
          return (
            <Link
              key={c.izvedbaId}
              href={`/izvedba/${c.izvedbaId}`}
              aria-label={poteklo ? B.izvedba.opozoriloKonec(c.ime, c.razlog) : `${c.ime}: ${B.izvedba.cakaSe(c.razlog)}`}
              className={`${cip} ${poteklo ? "border-red-700 bg-red-600 text-white" : "border-green-500 bg-white"}`}
            >
              {poteklo ? <BellRing size={24} className="shrink-0" /> : <Hourglass size={24} className="shrink-0 text-green-800" />}
              <span className="truncate">{c.ime}</span>
              {!poteklo && <span className="ml-auto font-mono font-bold tabular-nums">{formatCas(preostalo)}</span>}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
