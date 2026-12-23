"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus } from "lucide-react";
import { useB } from "@/components/jezik";
import { OdpisObrazec } from "@/components/odpis-obrazec";
import { shraniOdpis } from "./akcije";
import type { MoznostiOdpisa } from "@/lib/podatki/tipi";

export function NovOdpis({ moznosti }: { moznosti: MoznostiOdpisa }) {
  const B = useB();
  const router = useRouter();
  const [odprt, setOdprt] = useState(false);
  const [shranjeno, setShranjeno] = useState(false);

  if (!odprt) {
    return (
      <div className="flex flex-col gap-3">
        {shranjeno && (
          <p className="flex items-center gap-2 rounded-xl bg-green-100 p-3 text-lg font-semibold text-green-900">
            <CheckCircle2 size={24} /> {B.odpis.shranjeno}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            setOdprt(true);
            setShranjeno(false);
          }}
          className="flex min-h-16 items-center justify-center gap-2 rounded-xl bg-green-800 text-2xl md:self-end md:px-8 font-bold text-white active:bg-green-900"
        >
          <Plus size={26} /> {B.odpis.nov}
        </button>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-4 border-b border-gray-300 pb-4 lg:max-w-3xl">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">{B.odpis.nov}</h2>
        <button
          type="button"
          onClick={() => setOdprt(false)}
          className="min-h-14 rounded-xl bg-gray-200 px-4 text-lg"
        >
          {B.izvedba.zapri}
        </button>
      </div>
      <OdpisObrazec
        moznosti={moznosti}
        shrani={shraniOdpis}
        poShranjevanju={() => {
          setOdprt(false);
          setShranjeno(true);
          router.refresh();
        }}
      />
    </section>
  );
}
