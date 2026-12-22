"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Undo2 } from "lucide-react";
import { useB } from "./jezik";
import { vrniKoncanoAkcija } from "@/app/(app)/plan-akcije";

type Razveljavljivo = { id: string; ime: string; prejsnje: "odprto" | "prevzeto" };

const DOGODEK = "pokazi-razveljavi";
const TRAJANJE_MS = 8000;

/** Po ✓ v planu: trak s pravkar končano nalogo in »Razveljavi«, kot v Gmailu (namesto okna Da/Ne). */
export function pokaziRazveljavi(r: Razveljavljivo) {
  window.dispatchEvent(new CustomEvent(DOGODEK, { detail: r }));
}

export function TrakRazveljavi() {
  const B = useB();
  const router = useRouter();
  const [r, setR] = useState<Razveljavljivo | null>(null);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  useEffect(() => {
    const ob = (e: Event) => {
      setNapaka(null);
      setR((e as CustomEvent<Razveljavljivo>).detail);
    };
    window.addEventListener(DOGODEK, ob);
    return () => window.removeEventListener(DOGODEK, ob);
  }, []);

  useEffect(() => {
    if (!r) return;
    const t = setTimeout(() => setR(null), TRAJANJE_MS);
    return () => clearTimeout(t);
  }, [r]);

  if (!r) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-30 flex items-center gap-3 rounded-full bg-gray-900 p-1 pl-4 text-white lg:right-auto lg:bottom-4 lg:left-32 lg:w-[32rem]"
    >
      <Check size={24} className="shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-lg">{napaka ?? `${r.ime} · ${B.plan.koncano}`}</span>
      <button
        type="button"
        disabled={poteka}
        onClick={() =>
          zacni(async () => {
            const x = await vrniKoncanoAkcija(r.id, r.prejsnje);
            if (!x.ok) return setNapaka(x.napaka);
            setR(null);
            router.refresh();
          })
        }
        className="flex min-h-14 shrink-0 items-center gap-2 rounded-full bg-white/20 px-4 text-lg font-semibold disabled:opacity-40"
      >
        <Undo2 size={22} aria-hidden /> {B.plan.razveljavi}
      </button>
    </div>
  );
}
