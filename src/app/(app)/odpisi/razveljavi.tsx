"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Undo2 } from "lucide-react";
import { useB } from "@/components/jezik";
import { razveljaviOdpisAkcija } from "./akcije";

/** Dva pritiska: prvi vpraša, drugi razveljavi. */
export function Razveljavi({ id }: { id: string }) {
  const B = useB();
  const router = useRouter();
  const [vprasam, setVprasam] = useState(false);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  return (
    <>
      <button
        type="button"
        disabled={poteka}
        onClick={() => {
          if (!vprasam) return setVprasam(true);
          zacni(async () => {
            const r = await razveljaviOdpisAkcija(id);
            setNapaka(r.ok ? null : r.napaka);
            router.refresh();
          });
        }}
        className={`flex min-h-14 items-center justify-center gap-2 self-start rounded-xl px-4 text-lg font-bold disabled:opacity-40 ${
          vprasam ? "bg-red-700 text-white" : "bg-gray-200 text-red-800"
        }`}
      >
        <Undo2 size={22} /> {vprasam ? B.odpis.razveljaviVprasanje : B.odpis.razveljavi}
      </button>
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
    </>
  );
}
