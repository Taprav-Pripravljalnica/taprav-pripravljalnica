"use client";

import { useB } from "@/components/jezik";

export default function Napaka({ retry }: { error: unknown; retry: () => void }) {
  const B = useB();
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
