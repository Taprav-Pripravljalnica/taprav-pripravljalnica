"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { useB } from "@/components/jezik";

export function Kopiraj({ besedilo, siv = false }: { besedilo: string; siv?: boolean }) {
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
      className={`flex min-h-14 items-center justify-center gap-2 rounded-xl px-4 text-lg font-bold ${siv ? "bg-gray-200" : "bg-green-800 text-white"}`}
    >
      <Copy size={22} /> {kopirano ? B.seznam.kopirano : B.seznam.kopiraj}
    </button>
  );
}
