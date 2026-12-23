"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { JEZIKI } from "@/lib/podatki/tipi";
import { nastaviJezikAkcija } from "@/app/jezik-akcije";
import { useB, useJezik } from "./jezik";

/** Izbira jezika vmesnika (SL / EN). */
export function IzbiraJezika() {
  const B = useB();
  const jezik = useJezik();
  const router = useRouter();
  const [poteka, zacni] = useTransition();
  return (
    <label className="flex items-center gap-1 rounded-xl bg-gray-200 px-2">
      <span className="sr-only">{B.jezik.izbira}</span>
      <select
        value={jezik}
        disabled={poteka}
        aria-label={B.jezik.izbira}
        onChange={(e) =>
          zacni(async () => {
            await nastaviJezikAkcija(e.target.value);
            router.refresh();
          })
        }
        className="min-h-10 bg-transparent text-lg font-bold uppercase"
      >
        {JEZIKI.map((j) => (
          <option key={j} value={j} label={j.toUpperCase()}>
            {B.jezik.imena[j]}
          </option>
        ))}
      </select>
    </label>
  );
}
