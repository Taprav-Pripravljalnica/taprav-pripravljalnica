"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellRing } from "lucide-react";
import { useB } from "@/components/jezik";
import { alarm } from "@/lib/alarm";
import { svezaOpozorila } from "@/app/opozorila-akcije";

export interface Cakajoca {
  izvedbaId: string;
  ime: string;
  razlog: string;
  od: number;
  do: number;
}

/**
 * Ko čakanje (npr. hlajenje) poteče: pasica na vrhu zaslona, zvok in vibracija
 * – kjerkoli v aplikaciji. (Ko je aplikacija zaprta, opozorila ni; to bi
 * zahtevalo potisna obvestila.)
 */
export function Opozorilnik({ cakajoce, casStreznika }: { cakajoce: Cakajoca[]; casStreznika: number }) {
  const B = useB();
  const pot = usePathname();
  const [zamik] = useState(() => casStreznika - Date.now());
  const [zdaj, setZdaj] = useState(() => Date.now() + zamik);
  const [utisano, setUtisano] = useState<string[]>([]);
  // Ogrodje strani se ob preklopu zaslona ne naloži znova, zato stanje preverimo sami.
  const [seznam, setSeznam] = useState(cakajoce);
  const [prejsnji, setPrejsnji] = useState(cakajoce);
  if (prejsnji !== cakajoce) {
    setPrejsnji(cakajoce);
    setSeznam(cakajoce);
  }

  useEffect(() => {
    const t = setInterval(() => setZdaj(Date.now() + zamik), 1000);
    return () => clearInterval(t);
  }, [zamik]);

  // Zaslon same izvedbe ima svoje opozorilo
  const potekle = seznam.filter((c) => c.do <= zdaj && !pot.includes(c.izvedbaId));
  const glasne = potekle.filter((c) => !utisano.includes(`${c.izvedbaId}:${c.do}`));
  const zvoni = glasne.length > 0;

  const opozarja = potekle.length > 0;
  useEffect(() => {
    if (!opozarja) return;
    // Ne router.refresh(): brez povezave bi ta med izvedbo naložil stran znova.
    const preveri = () => {
      if (document.visibilityState === "visible") svezaOpozorila().then(setSeznam).catch(() => {});
    };
    preveri();
    const t = setInterval(preveri, 10_000);
    document.addEventListener("visibilitychange", preveri);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", preveri);
    };
  }, [opozarja, pot]);

  useEffect(() => {
    if (!zvoni) return;
    alarm();
    const t = setInterval(alarm, 15_000);
    return () => clearInterval(t);
  }, [zvoni]);

  if (!potekle.length) return null;
  return (
    <div className="sticky top-0 z-30 flex flex-col gap-1">
      {potekle.map((c) => (
        <div
          key={c.izvedbaId}
          role="alert"
          className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-white ${
            utisano.includes(`${c.izvedbaId}:${c.do}`) ? "bg-red-700" : "animate-pulse bg-red-600"
          }`}
        >
          <span className="flex items-center gap-2 text-lg font-bold">
            <BellRing size={24} /> {B.izvedba.opozoriloKonec(c.ime, c.razlog)}
          </span>
          <span className="flex gap-2">
            <button
              type="button"
              onClick={() => setUtisano((u) => [...u, `${c.izvedbaId}:${c.do}`])}
              className="min-h-14 rounded-xl bg-white/20 px-4 text-lg font-semibold"
            >
              {B.izvedba.utisaj}
            </button>
            <Link href={`/izvedba/${c.izvedbaId}`} className="flex min-h-14 items-center rounded-xl bg-white px-4 text-lg font-bold text-red-800">
              {B.izvedba.odpri}
            </Link>
          </span>
        </div>
      ))}
    </div>
  );
}
