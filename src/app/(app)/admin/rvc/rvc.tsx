"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { isci } from "@/lib/iskanje";
import type { PodatkiRvc, PovzetekRvc } from "@/lib/rvc-streznik";
import { odlociRvcAkcija, potrdiCenoRvcAkcija, uvozRvcAkcija } from "./akcije";

const gumb = "flex min-h-12 items-center justify-center rounded-xl px-6 text-xl font-bold disabled:opacity-40";
const manjsi = "flex min-h-11 items-center rounded-lg px-3 text-base font-semibold disabled:opacity-40";
const evro = (n: number) => new Intl.NumberFormat("sl-SI", { style: "currency", currency: "EUR", minimumFractionDigits: 2 }).format(n);
const MAX_VRSTIC = 100;

export function Rvc({ podatki }: { podatki: PodatkiRvc }) {
  const B = useB();
  const router = useRouter();
  const [datoteka, setDatoteka] = useState<File | null>(null);
  const [povzetek, setPovzetek] = useState<PovzetekRvc | null>(null);
  const [koncano, setKoncano] = useState(false);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  const [iskanje, setIskanje] = useState("");
  const [samoCakajoce, setSamoCakajoce] = useState(true);
  const [izbira, setIzbira] = useState<Record<string, string>>({});

  const poslji = (zapisi: boolean) =>
    zacni(async () => {
      if (!datoteka) return;
      const f = new FormData();
      f.set("datoteka", datoteka);
      setNapaka(null);
      const r = await uvozRvcAkcija(f, zapisi);
      if (!r.ok) return setNapaka(r.napaka);
      setPovzetek(r.povzetek);
      setKoncano(zapisi);
      if (zapisi) router.refresh();
    });

  const izvedi = (fn: () => Promise<{ ok: boolean; napaka?: string }>) =>
    zacni(async () => {
      const r = await fn();
      if (!r.ok) return setNapaka(r.napaka ?? null);
      setNapaka(null);
      router.refresh();
    });

  const cene = useMemo(() => isci(podatki.cene.filter((c) => !samoCakajoce || c.stanje === "caka"), iskanje, (c) => c.ime), [podatki.cene, iskanje, samoCakajoce]);
  const normativi = useMemo(() => isci(podatki.normativi.filter((n) => !samoCakajoce || n.stanje === "caka"), iskanje, (n) => `${n.izdelek} ${n.vir}`), [podatki.normativi, iskanje, samoCakajoce]);
  const stanje = (s: string) => (s === "potrjeno" ? B.rvc.potrjeno : s === "zavrnjeno" ? B.rvc.zavrnjeno : B.rvc.caka);

  return (
    <div className="flex flex-col gap-4">
      {napaka && <p role="alert" className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      <div className="flex flex-col gap-3 rounded-xl border border-gray-300 p-4">
        <h2 className="text-2xl font-bold">{B.rvc.uvoz}</h2>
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
          <button type="button" disabled={!datoteka || poteka} onClick={() => poslji(false)} className={`${gumb} border-2 border-green-900 text-green-900`}>{B.rvc.preveri}</button>
          {povzetek && !koncano && povzetek.napake.length === 0 && (
            <button type="button" disabled={poteka} onClick={() => poslji(true)} className={`${gumb} bg-green-900 text-white`}>{B.rvc.uvozi}</button>
          )}
        </div>
        {koncano && <p role="status" className="rounded-lg bg-green-100 p-3 text-lg text-green-900">{B.rvc.koncano}</p>}
        {povzetek && (
          <div className="flex flex-col gap-1 text-lg">
            <p className="font-semibold">{povzetek.vrsta === "cena" ? B.rvc.cene : B.rvc.normativi}: {B.rvc.povzetek(povzetek.predlogov, povzetek.novi, povzetek.spremenjeni, povzetek.enaki)}</p>
            {povzetek.napake.map((n) => <p key={n} className="font-semibold text-red-900">{n}</p>)}
          </div>
        )}
      </div>

      {(podatki.cene.length > 0 || podatki.normativi.length > 0) && (
        <div className="flex flex-col gap-3">
          <IskalnoPolje vrednost={iskanje} naSpremembo={setIskanje} besedilo={B.rvc.isci} />
          <label className="flex min-h-11 items-center gap-2 text-lg">
            <input type="checkbox" checked={samoCakajoce} onChange={(e) => setSamoCakajoce(e.target.checked)} className="size-5" />
            {B.rvc.samoCakajoce}
          </label>
        </div>
      )}

      {podatki.cene.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-gray-300 p-4">
          <h2 className="text-2xl font-bold">{B.rvc.cene} ({cene.length})</h2>
          <ul className="flex flex-col gap-2">
            {cene.slice(0, MAX_VRSTIC).map((c) => {
              const izbrana = izbira[c.kljuc] ?? c.surovinaId ?? "";
              const s = podatki.surovine.find((x) => x.id === izbrana);
              const ustreza = !!s && (s.enota === "g" ? c.enota === "kg" : c.enota === "kos");
              return (
                <li key={c.kljuc} className="flex flex-col gap-2 rounded-lg bg-gray-50 p-3 lg:flex-row lg:items-center">
                  <span className="flex-1 text-lg">
                    <span className="font-semibold">{c.ime}</span> · RVC {evro(c.cena)}/{c.enota}
                    {c.trenutna !== null && <span className="text-gray-600"> · {B.rvc.zdaj} {evro(c.trenutna)}</span>}
                    {c.dobavitelj && <span className="text-gray-600"> · {c.dobavitelj}</span>}
                  </span>
                  {c.stanje === "caka" ? (
                    <>
                      <select value={izbrana} onChange={(e) => setIzbira({ ...izbira, [c.kljuc]: e.target.value })} className="h-11 rounded-xl border border-gray-300 px-3 text-lg lg:w-72">
                        <option value="">{B.rvc.izberiSurovino}</option>
                        {podatki.surovine.map((x) => <option key={x.id} value={x.id}>{x.ime}</option>)}
                      </select>
                      <button type="button" disabled={poteka || !ustreza} onClick={() => izvedi(() => potrdiCenoRvcAkcija(c.kljuc, izbrana))} className={`${manjsi} bg-green-900 text-white`}>
                        {!izbira[c.kljuc] && c.surovinaId && !c.natancno ? B.rvc.potrdiPredlog : B.rvc.potrdi}
                      </button>
                      <button type="button" disabled={poteka} onClick={() => izvedi(() => odlociRvcAkcija([c.kljuc], "zavrnjeno"))} className={`${manjsi} bg-gray-200`}>{B.rvc.zavrni}</button>
                      {izbrana && !ustreza && <span className="text-base font-semibold text-red-900">{B.rvc.enotaNe}</span>}
                    </>
                  ) : (
                    <span className="text-lg font-semibold">{stanje(c.stanje)}{c.surovinaIme ? ` · ${c.surovinaIme}` : ""}</span>
                  )}
                </li>
              );
            })}
          </ul>
          {cene.length > MAX_VRSTIC && <p className="text-lg text-gray-600">{B.rvc.dalje(cene.length - MAX_VRSTIC)}</p>}
        </div>
      )}

      {podatki.normativi.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-gray-300 p-4">
          <h2 className="text-2xl font-bold">{B.rvc.normativi} ({normativi.length})</h2>
          <p className="text-lg text-gray-700">{B.rvc.normativiOpis}</p>
          <ul className="flex flex-col gap-2">
            {normativi.slice(0, MAX_VRSTIC).map((n) => (
              <li key={`${n.vir}|${n.izdelek}`} className="rounded-lg bg-gray-50 p-3">
                <details>
                  <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2 text-lg">
                    <span className="font-semibold">{n.izdelek}</span>
                    <span className="text-gray-600">· {n.vir} · {B.rvc.sestavin(n.sestavine.length)}{n.recept ? ` · ${B.rvc.recept}: ${n.recept}` : ""} · {stanje(n.stanje)}</span>
                  </summary>
                  <ul className="list-disc py-2 pl-6 text-lg">
                    {n.sestavine.map((s) => <li key={s.ime}>{s.ime}: {Math.round(s.kolicina * 1e4) / 1e4} {s.enota}</li>)}
                  </ul>
                </details>
                {n.stanje === "caka" && (
                  <div className="mt-2 flex gap-2">
                    <button type="button" disabled={poteka} onClick={() => izvedi(() => odlociRvcAkcija(n.kljuci, "potrjeno"))} className={`${manjsi} bg-green-900 text-white`}>{B.rvc.potrdi}</button>
                    <button type="button" disabled={poteka} onClick={() => izvedi(() => odlociRvcAkcija(n.kljuci, "zavrnjeno"))} className={`${manjsi} bg-gray-200`}>{B.rvc.zavrni}</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {normativi.length > MAX_VRSTIC && <p className="text-lg text-gray-600">{B.rvc.dalje(normativi.length - MAX_VRSTIC)}</p>}
        </div>
      )}
    </div>
  );
}
