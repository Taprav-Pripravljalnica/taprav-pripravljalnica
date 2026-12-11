"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { JEZIKI } from "@/lib/podatki/tipi";
import { nastaviJezikAkcija } from "@/app/jezik-akcije";
import { useB, useJezik } from "./jezik";

/** Izbira jezika vmesnika (SL / EN / HI). */
export function IzbiraJezika({ temno = true }: { temno?: boolean }) {
  const B = useB();
  const jezik = useJezik();
  const router = useRouter();
  const [poteka, zacni] = useTransition();
  return (
    <label className={`flex items-center gap-1 rounded-xl px-2 ${temno ? "bg-white/15 text-white" : "bg-gray-200"}`}>
      <Languages size={22} aria-hidden />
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
        className={`min-h-10 bg-transparent text-lg font-bold uppercase ${temno ? "text-white [&>option]:text-black" : ""}`}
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
