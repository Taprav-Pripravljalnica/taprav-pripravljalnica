"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { useB } from "@/components/jezik";
import { NAJVEC_WINDOWS, povezavaMail } from "@/lib/nabava";

/** Odpre mail nabavniku. Predolg seznam na Windows: besedilo gre v odložišče, mail se odpre brez telesa. */
export function Poslji({ naslov, zadeva, besedilo, siv = false }: { naslov: string; zadeva: string; besedilo: string; siv?: boolean }) {
  const B = useB();
  const [sporocilo, setSporocilo] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={async () => {
          let povezava = povezavaMail(naslov, zadeva, besedilo);
          if (/Windows/.test(navigator.userAgent) && povezava.length > NAJVEC_WINDOWS) {
            try {
              await navigator.clipboard.writeText(besedilo);
            } catch {
              return setSporocilo(B.naslednji.kopiranjeNiUspelo);
            }
            setSporocilo(B.naslednji.predolgo);
            povezava = povezavaMail(naslov, zadeva, "");
          } else setSporocilo(null);
          window.location.href = povezava;
        }}
        className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-xl px-4 text-lg font-bold ${siv ? "bg-gray-200" : "bg-green-800 text-white"}`}
      >
        <Mail size={22} /> {B.naslednji.poslji}
      </button>
      {sporocilo && (
        <p role="status" className="rounded-lg bg-amber-100 p-3 text-lg text-amber-900">
          {sporocilo}
        </p>
      )}
    </div>
  );
}
