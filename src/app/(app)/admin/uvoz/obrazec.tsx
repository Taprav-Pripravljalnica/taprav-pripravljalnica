"use client";

import { useState, useTransition } from "react";
import { useB } from "@/components/jezik";
import type { PovzetekUvoza } from "@/lib/uvoz-streznik";
import { uvozAkcija } from "./akcije";

const gumb = "flex min-h-12 items-center justify-center rounded-xl px-6 text-xl font-bold disabled:opacity-40";

function Seznam({ naslov, vrstice }: { naslov: string; vrstice: string[] }) {
  if (!vrstice.length) return null;
  return (
    <div>
      <h2 className="text-xl font-bold">{naslov}</h2>
      <ul className="list-disc pl-6 text-lg">
        {vrstice.map((v, i) => (
          <li key={i}>{v}</li>
        ))}
      </ul>
    </div>
  );
}

export function ObrazecUvoza() {
  const B = useB();
  const [datoteka, setDatoteka] = useState<File | null>(null);
  const [povzetek, setPovzetek] = useState<PovzetekUvoza | null>(null);
  const [koncano, setKoncano] = useState(false);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  const poslji = (zapisi: boolean) =>
    zacni(async () => {
      if (!datoteka) return;
      if (datoteka.size > 900_000) return setNapaka(B.uvoz.prevelika);
      const f = new FormData();
      f.set("datoteka", datoteka);
      setNapaka(null);
      try {
        const r = await uvozAkcija(f, zapisi);
        if (!r.ok) return setNapaka(r.napaka);
        setPovzetek(r.povzetek);
        setKoncano(zapisi);
      } catch {
        setNapaka(B.uvoz.napaka);
      }
    });

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.uvoz.datoteka}
        <input
          type="file"
          accept=".xlsx"
          disabled={poteka}
          onChange={(e) => {
            setDatoteka(e.target.files?.[0] ?? null);
            setPovzetek(null);
            setKoncano(false);
            setNapaka(null);
          }}
          className="rounded-xl border border-gray-300 p-3 text-lg font-normal"
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={!datoteka || poteka} onClick={() => poslji(false)} className={`${gumb} border-2 border-green-900 text-green-900`}>
          {B.uvoz.preveri}
        </button>
        {povzetek && !koncano && (
          <button type="button" disabled={poteka} onClick={() => poslji(true)} className={`${gumb} bg-green-900 text-white`}>
            {B.uvoz.uvozi}
          </button>
        )}
      </div>
      {napaka && <p role="alert" className="rounded-lg bg-red-100 p-3 text-lg text-red-900">{napaka}</p>}
      {koncano && <p role="status" className="rounded-lg bg-green-100 p-3 text-lg text-green-900">{B.uvoz.koncano}</p>}
      {povzetek && (
        <>
          <ul className="text-xl font-semibold">
            <li>{B.uvoz.novi(povzetek.novi.length)}</li>
            <li>{B.uvoz.posodobljeni(povzetek.posodobljeni.length)}</li>
            <li>{B.uvoz.nespremenjeni(povzetek.nespremenjeni)}</li>
            <li>{B.uvoz.stevila(povzetek.sestavin, povzetek.korakov, povzetek.meritev)}</li>
          </ul>
          <Seznam naslov={B.uvoz.posodobljeni(povzetek.posodobljeni.length)} vrstice={povzetek.posodobljeni} />
          <Seznam naslov={B.uvoz.opozorila} vrstice={povzetek.opozorila} />
          <Seznam naslov={B.uvoz.noveSurovine} vrstice={povzetek.noveSurovine} />
          <Seznam naslov={B.uvoz.noviStroji} vrstice={povzetek.noviStroji} />
          <Seznam naslov={B.uvoz.kapacitete} vrstice={povzetek.kapacitete} />
        </>
      )}
    </div>
  );
}
