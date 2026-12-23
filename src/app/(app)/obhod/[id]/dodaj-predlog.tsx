"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useB } from "@/components/jezik";
import { dodajPredlogAkcija } from "../akcije";

export function DodajPredlog({ receptId, ciklicni, napis }: { receptId: string; ciklicni?: boolean; napis?: string }) {
  const B = useB();
  const router = useRouter();
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={poteka}
        onClick={() =>
          zacni(async () => {
            const r = await dodajPredlogAkcija(receptId, ciklicni);
            setNapaka(r.ok ? null : r.napaka);
            router.refresh();
          })
        }
        className="flex min-h-14 items-center gap-1 rounded-xl bg-gray-200 px-4 text-lg font-bold text-green-900 disabled:opacity-40"
      >
        <Plus size={22} /> {napis ?? B.zaloga.dodajVPlan}
      </button>
      {napaka && <span className="rounded-lg bg-red-100 p-2 font-semibold text-red-900">{napaka}</span>}
    </span>
  );
}
