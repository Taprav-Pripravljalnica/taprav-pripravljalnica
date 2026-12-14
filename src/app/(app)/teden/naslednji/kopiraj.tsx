"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { useB } from "@/components/jezik";

export function Kopiraj({ besedilo }: { besedilo: string }) {
  const B = useB();
  const [kopirano, setKopirano] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(besedilo);
        setKopirano(true);
        setTimeout(() => setKopirano(false), 2500);
      }}
      className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-green-800 px-4 text-lg font-bold text-white"
    >
      <Copy size={22} /> {kopirano ? B.seznam.kopirano : B.seznam.kopiraj}
    </button>
  );
}
