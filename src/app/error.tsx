"use client";

import { useEffect } from "react";
import { javiNapakoAkcija } from "@/app/tezave-akcije";
import { useB } from "@/components/jezik";
import { zabeleziNapako } from "@/lib/tezave";

export default function Napaka({ error, retry }: { error: unknown; retry: () => void }) {
  const B = useB();
  useEffect(() => {
    const sporocilo = zabeleziNapako(error);
    // ni povezave ali je objavljena nova različica: zrušitev ostane vidna samo v pomnilniku strani
    javiNapakoAkcija({ sporocilo, zaslon: location.pathname + location.search, naprava: navigator.userAgent, velikost: `${innerWidth}x${innerHeight}` }).catch(() => {});
  }, [error]);
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-2xl font-bold">{B.sesutje.naslov}</h1>
      <p className="text-lg text-gray-600">{B.sesutje.namig}</p>
      <button type="button" onClick={() => retry()} className="min-h-10 rounded-xl bg-green-700 px-6 text-lg font-bold text-white active:bg-green-800">
        {B.sesutje.znova}
      </button>
    </div>
  );
}
