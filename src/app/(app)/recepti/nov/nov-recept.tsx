"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { isci } from "@/lib/iskanje";
import { podvojiReceptAkcija } from "../akcije";

type Vrstica = { id: string; ime: string; kategorija: string | null };

export function NovRecept({ recepti, iz }: { recepti: Vrstica[]; iz: string | null }) {
  const B = useB();
  const router = useRouter();
  const [ime, setIme] = useState("");
  const [izbran, setIzbran] = useState(() => recepti.find((r) => r.id === iz) ?? null);
  const [iskano, setIskano] = useState("");
  const [napake, setNapake] = useState<string[]>([]);
  const [shranjujem, zacni] = useTransition();
  const zadetki = isci(recepti, iskano, (r) => `${r.ime} ${r.kategorija ?? ""}`);

  function ustvari() {
    if (!izbran) return;
    zacni(async () => {
      const r = await podvojiReceptAkcija(izbran.id, ime);
      if (!r.ok) return setNapake(r.napake);
      router.replace(`/recepti/${r.vrednost}`);
    });
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        ustvari();
      }}
    >
      <p className="text-lg text-gray-700">{B.novRecept.pojasnilo}</p>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.novRecept.ime}
        <input value={ime} maxLength={120} onChange={(e) => setIme(e.target.value)} className="min-h-14 rounded-xl border border-gray-300 px-3 text-xl font-normal" />
      </label>
      {napake.length > 0 && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-lg text-red-900">
          {napake.join(" ")}
        </p>
      )}
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{B.novRecept.iz}</h2>
        {izbran ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-300 bg-white p-3">
            <span className="text-xl font-semibold">{izbran.ime}</span>
            <button type="button" onClick={() => setIzbran(null)} className="min-h-14 shrink-0 rounded-xl bg-gray-200 px-4 text-lg font-semibold">
              {B.novRecept.zamenjaj}
            </button>
          </div>
        ) : (
          <>
            <IskalnoPolje vrednost={iskano} naSpremembo={setIskano} besedilo={B.recepti.isci} />
            {zadetki.length === 0 && <p className="text-lg text-gray-600">{B.recepti.niZadetkov}</p>}
            <ul className="flex flex-col gap-2 lg:grid lg:grid-cols-2 2xl:grid-cols-3">
              {zadetki.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setIzbran(r)} className="min-h-14 w-full rounded-xl border border-gray-300 bg-white px-4 py-2 text-left text-xl active:bg-green-50">
                    {r.ime}
                    {r.kategorija && <span className="block text-base text-gray-600">{r.kategorija}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <SpodnjaVrstica>
        <button type="button" onClick={() => router.back()} disabled={shranjujem} className="min-h-14 flex-1 rounded-xl bg-gray-200 px-4 text-lg font-semibold">
          {B.splosno.preklici}
        </button>
        <button type="submit" disabled={shranjujem || !izbran || !ime.trim()} className="min-h-14 flex-1 rounded-xl bg-green-800 px-4 text-lg font-semibold text-white active:bg-green-900 disabled:opacity-40">
          {B.novRecept.ustvari}
        </button>
      </SpodnjaVrstica>
    </form>
  );
}
