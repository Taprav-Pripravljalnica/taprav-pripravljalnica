"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, CheckCircle2 } from "lucide-react";
import { useB } from "@/components/jezik";
import type { PodatkiCenikov } from "@/lib/ceniki-streznik";
import { izracunajMarzo, veljavnaCena } from "@/lib/ceniki";
import { dodajKupcaAkcija, arhivirajKupcaAkcija, nastaviCenoAkcija, type RezultatCenikov } from "./akcije";

const polje = "h-10 rounded-xl border border-gray-300 px-3 text-lg";
const KAJ_CE = "kaj-ce";
const evro = (n: number) => new Intl.NumberFormat("sl-SI", { style: "currency", currency: "EUR" }).format(n);
const stevilo = (s: string) => {
  const n = Number(s.trim().replace(",", "."));
  return s.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null;
};

/** ureja = false: samo ogled (urejanje strežnik tako ali tako dovoli samo adminu). */
export function Ceniki({ podatki, danes, ureja }: { podatki: PodatkiCenikov; danes: string; ureja: boolean }) {
  const B = useB();
  const router = useRouter();
  const [izbran, setIzbran] = useState<string>(KAJ_CE);
  const [ime, setIme] = useState("");
  const [opomba, setOpomba] = useState("");
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  const aktivni = podatki.kupci.filter((k) => k.aktiven);
  const kupecId = izbran === KAJ_CE ? null : izbran;

  const izvedi = (fn: () => Promise<RezultatCenikov>, poUspehu?: () => void) =>
    zacni(async () => {
      const r = await fn();
      if (!r.ok) return setNapaka(r.napaka);
      setNapaka(null);
      poUspehu?.();
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      <div className="flex flex-col gap-3 rounded-xl border border-gray-300 p-4">
        <h2 className="text-2xl font-bold">{B.ceniki.kupci}</h2>
        <ul className="flex flex-col gap-2">
          {podatki.kupci.map((k) => (
            <li key={k.id} className="flex items-center gap-3">
              <span className={`flex-1 text-lg ${k.aktiven ? "font-semibold" : "text-gray-500 line-through"}`}>
                {k.ime}
                {k.opomba && <span className="ml-2 font-normal text-gray-600">· {k.opomba}</span>}
              </span>
              {ureja && <button
                type="button"
                disabled={poteka}
                onClick={() => izvedi(() => arhivirajKupcaAkcija(k.id, !k.aktiven))}
                className="flex min-h-11 items-center gap-1 rounded-lg bg-gray-200 px-3 text-base font-semibold disabled:opacity-40"
              >
                {k.aktiven ? <Archive size={18} /> : <ArchiveRestore size={18} />}
                {k.aktiven ? B.ceniki.arhiviraj : B.ceniki.obnovi}
              </button>}
            </li>
          ))}
          {podatki.kupci.length === 0 && <li className="text-gray-600">{B.ceniki.brezKupcev}</li>}
        </ul>
        {ureja && <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-base font-semibold">
            {B.ceniki.imeKupca}
            <input value={ime} onChange={(e) => setIme(e.target.value)} className={`${polje} w-64 font-normal`} />
          </label>
          <label className="flex flex-col gap-1 text-base font-semibold">
            {B.ceniki.opomba}
            <input value={opomba} onChange={(e) => setOpomba(e.target.value)} className={`${polje} w-64 font-normal`} />
          </label>
          <button
            type="button"
            disabled={poteka || !ime.trim()}
            onClick={() => izvedi(() => dodajKupcaAkcija(ime, opomba), () => { setIme(""); setOpomba(""); })}
            className="min-h-10 rounded-xl bg-green-800 px-4 text-lg font-bold text-white disabled:opacity-40"
          >
            {B.ceniki.dodajKupca}
          </button>
        </div>}
      </div>

      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-lg font-semibold">
          {B.ceniki.cenikZa}
          <select value={izbran} onChange={(e) => setIzbran(e.target.value)} className={`${polje} max-w-sm font-normal`}>
            <option value={KAJ_CE}>{B.ceniki.kajCe}</option>
            {aktivni.map((k) => (
              <option key={k.id} value={k.id}>{k.ime}</option>
            ))}
          </select>
        </label>
        {ureja && kupecId === null && <p className="text-gray-700">{B.ceniki.kajCePojasnilo}</p>}
        {ureja && <p className="text-gray-700">{B.ceniki.pojasnilo}</p>}
        <ul className="flex flex-col gap-3">
          {podatki.vrstice.map((v) => {
            const trenutna = veljavnaCena(podatki.vnosi, kupecId, v.receptId, v.embalazaKljuc, danes);
            return (
              <VrsticaCene
                key={`${izbran}|${v.receptId}|${v.embalazaKljuc}|${trenutna?.id ?? ""}`}
                vrstica={v}
                trenutna={trenutna?.cenaEur ?? null}
                veljaOd={trenutna?.veljaOd ?? null}
                danes={danes}
                poteka={poteka}
                ureja={ureja}
                shrani={(cena, veljaOd) =>
                  izvedi(() => nastaviCenoAkcija({ kupecId, receptId: v.receptId, embalazaKljuc: v.embalazaKljuc, cena, veljaOd }))
                }
              />
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function VrsticaCene({
  vrstica: v, trenutna, veljaOd, danes, poteka, ureja, shrani,
}: {
  vrstica: PodatkiCenikov["vrstice"][number];
  trenutna: number | null;
  veljaOd: string | null;
  danes: string;
  poteka: boolean;
  ureja: boolean;
  shrani: (cena: string, veljaOd: string) => void;
}) {
  const B = useB();
  const [cena, setCena] = useState(trenutna === null ? "" : String(trenutna).replace(".", ","));
  const [datum, setDatum] = useState(danes);
  const n = stevilo(cena);
  const marza = useMemo(() => (n === null ? null : izracunajMarzo(n, v.strosekNaKos)), [n, v.strosekNaKos]);
  const spremenjeno = n !== null && n !== trenutna;
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-gray-300 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-lg font-bold">
          {v.recept} · {v.embalaza}
          <span className="ml-2 font-normal text-gray-600">({v.vsebinaG} g)</span>
        </span>
        <span className="text-lg">
          {B.ceniki.strosek}: <b>{evro(v.strosekNaKos)}</b>
          {v.strosekNepopoln && (
            <span className="ml-2 rounded bg-amber-100 px-1 text-sm font-semibold text-amber-900" title={v.strosekManjka.join(", ")}>
              {B.strosek.nepopoln}
            </span>
          )}
        </span>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {!ureja && <span className="text-lg">{B.ceniki.cena}: <b>{trenutna === null ? "–" : evro(trenutna)}</b></span>}
        {ureja && <><label className="flex flex-col gap-1 text-base font-semibold">
          {B.ceniki.cena}
          <input inputMode="decimal" value={cena} onChange={(e) => setCena(e.target.value)} className={`${polje} w-32 font-normal`} />
        </label>
        <label className="flex flex-col gap-1 text-base font-semibold">
          {B.ceniki.veljaOd}
          <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className={`${polje} font-normal`} />
        </label>
        <button
          type="button"
          disabled={poteka || !spremenjeno}
          onClick={() => shrani(cena, datum)}
          className="min-h-10 rounded-xl bg-green-800 px-4 text-lg font-bold text-white disabled:opacity-40"
        >
          {B.ceniki.shrani}
        </button></>}
        {marza && (
          <span className={`text-lg font-bold ${marza.eur < 0 ? "text-red-800" : "text-green-900"}`}>
            {B.ceniki.marza}: {evro(marza.eur)}{marza.pct !== null && ` (${String(marza.pct).replace(".", ",")} %)`}
          </span>
        )}
        {!spremenjeno && trenutna !== null && veljaOd && (
          <span className="flex items-center gap-1 text-gray-700">
            <CheckCircle2 size={18} /> {B.ceniki.veljaOd} {veljaOd}
          </span>
        )}
      </div>
    </li>
  );
}
