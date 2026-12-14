"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import { uvoziPlanAkcija } from "../../plan-akcije";

export function UvozPlana() {
  const B = useB();
  const router = useRouter();
  const [izid, setIzid] = useState<Awaited<ReturnType<typeof uvoziPlanAkcija>> | null>(null);
  const [poteka, zacni] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.fiksne.uvoz}
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={poteka}
          className="min-h-10"
          onChange={(e) => {
            const datoteka = e.target.files?.[0];
            e.target.value = "";
            if (!datoteka) return;
            zacni(async () => {
              setIzid(await uvoziPlanAkcija(await datoteka.text()));
              router.refresh();
            });
          }}
        />
      </label>
      {izid && !izid.ok && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{izid.napaka}</p>}
      {izid?.ok && (
        <div className="rounded-lg bg-green-100 p-3 text-green-900">
          <p className="font-semibold">{B.fiksne.uvozeno(izid.dodanih, izid.preskocenih)}</p>
          {izid.brezRecepta.length > 0 && <p>{B.fiksne.brezRecepta}: {izid.brezRecepta.join(", ")}</p>}
        </div>
      )}
    </div>
  );
}
