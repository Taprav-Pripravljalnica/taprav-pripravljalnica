"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useB } from "@/components/jezik";
import { preracunajStrosekAkcija } from "./akcije";

/** Admin: ponoven izračun stroška izvedbe (npr. ko je dodana manjkajoča cena z datumom izvedbe). */
export function PreracunajStrosek({ izvedbaId }: { izvedbaId: string }) {
  const B = useB();
  const router = useRouter();
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        disabled={poteka}
        onClick={() =>
          zacni(async () => {
            const r = await preracunajStrosekAkcija(izvedbaId);
            if (!r.ok) return setNapaka(r.napaka);
            setNapaka(null);
            router.refresh();
          })
        }
        className="flex min-h-11 items-center gap-1 rounded-lg bg-gray-200 px-3 text-base font-semibold disabled:opacity-40"
      >
        <RefreshCw size={18} /> {B.rezultati.preracunaj}
      </button>
      {napaka && <span className="text-sm text-red-800">{napaka}</span>}
    </span>
  );
}
