"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { useB } from "@/components/jezik";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { isci } from "@/lib/iskanje";
import type { PodatkiProdaje, PovzetekProdaje } from "@/lib/prodaja-streznik";
import { povezavaProdajeAkcija, uvozProdajeAkcija } from "./akcije";

const gumb = "flex min-h-12 items-center justify-center rounded-xl px-6 text-xl font-bold disabled:opacity-40";
const evro = (n: number) => new Intl.NumberFormat("sl-SI", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const MAX_VRSTIC = 100;

export function Prodaja({ podatki }: { podatki: PodatkiProdaje }) {
  const B = useB();
  const router = useRouter();
  const [datoteka, setDatoteka] = useState<File | null>(null);
  const [povzetek, setPovzetek] = useState<PovzetekProdaje | null>(null);
  const [koncano, setKoncano] = useState(false);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  const [iskanje, setIskanje] = useState("");
  const [urejeno, setUrejeno] = useState<Record<string, { receptId: string | null; izloci: boolean }>>({});

  const poslji = (zapisi: boolean) =>
    zacni(async () => {
      if (!datoteka) return;
      const f = new FormData();
      f.set("datoteka", datoteka);
      setNapaka(null);
      const r = await uvozProdajeAkcija(f, zapisi);
      if (!r.ok) return setNapaka(r.napaka);
      setPovzetek(r.povzetek);
      setKoncano(zapisi);
      if (zapisi) router.refresh();
    });

  const imeRecepta = useMemo(() => new Map(podatki.recepti.map((r) => [r.id, r.ime])), [podatki.recepti]);
  const zadetki = useMemo(() => isci(podatki.artikli, iskanje, (a) => a.ime), [podatki.artikli, iskanje]);
  const stanje = (a: PodatkiProdaje["artikli"][number]) => urejeno[a.kljuc] ?? { receptId: a.receptId ?? a.predlogId, izloci: a.izloci };

  const shrani = (a: PodatkiProdaje["artikli"][number]) =>
    zacni(async () => {
      const s = stanje(a);
      const r = await povezavaProdajeAkcija({ kljuc: a.kljuc, ime: a.ime, receptId: s.receptId, izloci: s.izloci });
      if (!r.ok) return setNapaka(r.napaka);
      setNapaka(null);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      {napaka && <p role="alert" className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      <div className="flex flex-col gap-3 rounded-xl border border-gray-300 p-4">
        <h2 className="text-2xl font-bold">{B.prodaja.uvoz}</h2>
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={poteka}
          onChange={(e) => {
            setDatoteka(e.target.files?.[0] ?? null);
            setPovzetek(null);
            setKoncano(false);
            setNapaka(null);
          }}
          className="rounded-xl border border-gray-300 p-3 text-lg"
        />
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!datoteka || poteka} onClick={() => poslji(false)} className={`${gumb} border-2 border-green-900 text-green-900`}>
            {B.prodaja.preveri}
          </button>
          {povzetek && !koncano && povzetek.napake.length === 0 && (
            <button type="button" disabled={poteka} onClick={() => poslji(true)} className={`${gumb} bg-green-900 text-white`}>
              {B.prodaja.uvozi}
            </button>
          )}
        </div>
        {koncano && <p role="status" className="rounded-lg bg-green-100 p-3 text-lg text-green-900">{B.prodaja.koncano}</p>}
        {povzetek && (
          <div className="flex flex-col gap-2">
            <p className="text-lg">{B.prodaja.opombe(povzetek.izpuscenihNicelnih, povzetek.stornoVrstic)}</p>
            {povzetek.napake.map((n) => (
              <p key={n} className="text-lg font-semibold text-red-900">{n}</p>
            ))}
            <TabelaMesecev meseci={povzetek.meseci} />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-gray-300 p-4">
        <h2 className="text-2xl font-bold">{B.prodaja.zapisano}</h2>
        {podatki.meseci.length === 0 ? <p className="text-lg text-gray-600">{B.prodaja.prazno}</p> : <TabelaMesecev meseci={podatki.meseci} />}
        {podatki.stranke.length > 0 && (
          <p className="text-lg">
            {B.prodaja.stranke}: {podatki.stranke.map((s) => `${s.stranka} ${evro(s.vrednost)}`).join(" · ")}. {B.prodaja.kupci}: {podatki.kupci.join(", ") || "–"}.
          </p>
        )}
      </div>

      {podatki.artikli.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-gray-300 p-4">
          <h2 className="text-2xl font-bold">{B.prodaja.povezave}</h2>
          <p className="text-lg text-gray-700">{B.prodaja.povezaveOpis}</p>
          <IskalnoPolje vrednost={iskanje} naSpremembo={setIskanje} besedilo={B.prodaja.isciArtikel} />
          <ul className="flex flex-col gap-2">
            {zadetki.slice(0, MAX_VRSTIC).map((a) => {
              const s = stanje(a);
              return (
                <li key={a.kljuc} className="flex flex-col gap-2 rounded-lg bg-gray-50 p-3 lg:flex-row lg:items-center">
                  <span className="flex-1 text-lg font-semibold">
                    {a.ime} <span className="font-normal text-gray-600">· {evro(a.vrednost)} · {B.prodaja.mesecev(a.meseci)}</span>
                  </span>
                  <select
                    value={s.receptId ?? ""}
                    disabled={s.izloci}
                    onChange={(e) => setUrejeno({ ...urejeno, [a.kljuc]: { ...s, receptId: e.target.value || null } })}
                    className="h-11 rounded-xl border border-gray-300 px-3 text-lg lg:w-72"
                  >
                    <option value="">{B.prodaja.brezRecepta}</option>
                    {podatki.recepti.map((r) => (
                      <option key={r.id} value={r.id}>{r.ime}</option>
                    ))}
                  </select>
                  <label className="flex min-h-11 items-center gap-2 text-lg">
                    <input type="checkbox" checked={s.izloci} onChange={(e) => setUrejeno({ ...urejeno, [a.kljuc]: { ...s, izloci: e.target.checked } })} className="size-5" />
                    {B.prodaja.izloci}
                  </label>
                  <button type="button" disabled={poteka} onClick={() => shrani(a)} className="flex min-h-11 items-center gap-1 rounded-lg bg-gray-200 px-3 text-base font-semibold disabled:opacity-40">
                    {a.potrjeno && !urejeno[a.kljuc] && <CheckCircle2 size={18} className="text-green-900" />}
                    {a.potrjeno && !urejeno[a.kljuc] ? B.prodaja.potrjeno : !a.potrjeno && s.receptId && !urejeno[a.kljuc] ? B.prodaja.potrdiPredlog(imeRecepta.get(s.receptId) ?? "") : B.prodaja.shrani}
                  </button>
                </li>
              );
            })}
          </ul>
          {zadetki.length > MAX_VRSTIC && <p className="text-lg text-gray-600">{B.prodaja.dalje(zadetki.length - MAX_VRSTIC)}</p>}
        </div>
      )}
    </div>
  );
}

function TabelaMesecev({ meseci }: { meseci: PovzetekProdaje["meseci"] }) {
  const B = useB();
  const skupaj = meseci.reduce((s, m) => s + m.vrednost, 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-lg">
        <thead>
          <tr className="text-left text-base text-gray-600">
            <th className="py-1 pr-4">{B.prodaja.mesec}</th>
            <th className="py-1 pr-4 text-right">{B.prodaja.vrednost}</th>
            <th className="py-1 pr-4 text-right">{B.prodaja.direktno}</th>
            <th className="py-1 pr-4 text-right">B2B</th>
            <th className="py-1 text-right">{B.prodaja.artiklov}</th>
          </tr>
        </thead>
        <tbody>
          {meseci.map((m) => (
            <tr key={m.mesec} className="border-t border-gray-200">
              <td className="py-1 pr-4 font-semibold whitespace-nowrap">{m.mesec}</td>
              <td className="py-1 pr-4 text-right">{evro(m.vrednost)}</td>
              <td className="py-1 pr-4 text-right">{evro(m.direktno)}</td>
              <td className="py-1 pr-4 text-right">{evro(m.b2b)}</td>
              <td className="py-1 text-right">{m.vrstic}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-gray-300 font-bold">
            <td className="py-1 pr-4">{B.prodaja.skupaj}</td>
            <td className="py-1 pr-4 text-right">{evro(skupaj)}</td>
            <td colSpan={3} />
          </tr>
        </tbody>
      </table>
    </div>
  );
}
