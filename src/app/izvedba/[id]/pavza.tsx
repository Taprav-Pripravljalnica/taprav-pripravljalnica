"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, Coffee, Hourglass, ListTodo, Play } from "lucide-react";
import { useB } from "@/components/jezik";
import { formatCas } from "@/lib/izvedba";
import { Stevec } from "@/components/stevec";
import { alarm } from "@/lib/alarm";
import type { useIzvedba } from "./use-izvedba";
import type { Skupno } from "./izvedba-zaslon";
import { Dialog } from "./deli";
import { drugaAktivnaIzvedba } from "../akcije";

const HITRE_MINUTE = [10, 15, 30, 60];

/** »Na čakanje«: izdelek čaka (npr. hlajenje) s timerjem; oseba lahko dela drugo nalogo. */
export function NaCakanjeDialog({ s, zapri }: { s: Skupno; zapri: () => void }) {
  const B = useB();
  const korak = s.koraki.find((k) => k.korakSt === s.iz.stanje.trenutniKorakSt);
  const [minut, setMinut] = useState(korak?.timerMin ?? 30);
  const [razlog, setRazlog] = useState("");

  return (
    <Dialog
      naslov={B.izvedba.naCakanjeNaslov}
      zapri={zapri}
      gumb={
        <button
          type="button"
          disabled={!(minut >= 1)}
          onClick={() => {
            s.iz.dodaj({ vrsta: "na_cakanje", minut: Math.round(minut), razlog: razlog.trim() });
            zapri();
          }}
          className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-green-700 px-6 text-xl font-bold text-white active:bg-green-800 disabled:opacity-40 md:flex-none"
        >
          <Hourglass size={24} /> {B.izvedba.postaviNaCakanje}
        </button>
      }
    >
      <p className="text-lg text-gray-700">{B.izvedba.naCakanjePojasnilo}</p>
      <div className="flex flex-wrap gap-2">
        {HITRE_MINUTE.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMinut(m)}
            className={`min-h-14 min-w-12 rounded-xl px-3 text-xl font-bold ${minut === m ? "bg-green-700 text-white" : "bg-gray-200"}`}
          >
            {m}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xl font-semibold">{B.izvedba.minut}</span>
        <Stevec oznaka={B.izvedba.minut} korak={5} min={1} vrednost={minut} onChange={setMinut} />
      </div>
      <input
        value={razlog}
        onChange={(e) => setRazlog(e.target.value)}
        placeholder={B.izvedba.razlogCakanja}
        aria-label={B.izvedba.razlogCakanja}
        className="h-10 rounded-xl border border-gray-300 px-3 text-xl"
      />
    </Dialog>
  );
}

/** Med pavzo: čez cel zaslon, en velik gumb za nadaljevanje. */
export function PavzaPrekrivalo({ iz, izvedbaId, razlog }: { iz: ReturnType<typeof useIzvedba>; izvedbaId: string; razlog: string }) {
  const p = iz.stanje.vPavzi!;
  if (p.vrsta === "cakanje") return <CakanjePrekrivalo iz={iz} izvedbaId={izvedbaId} razlog={razlog} />;
  return <PremorPrekrivalo iz={iz} izvedbaId={izvedbaId} />;
}

/** Nadaljevanje po premoru ali čakanju: najprej preveri, ali medtem teče druga naloga. */
function useNadaljuj(iz: ReturnType<typeof useIzvedba>, izvedbaId: string) {
  const [druga, setDruga] = useState<{ id: string; ime: string } | null>(null);
  const [preverjam, setPreverjam] = useState(false);
  async function nadaljuj() {
    setPreverjam(true);
    // Brez povezave preverjanje ni mogoče; delo mora teči naprej.
    const aktivna = await drugaAktivnaIzvedba(izvedbaId).catch(() => null);
    setPreverjam(false);
    setDruga(aktivna);
    if (!aktivna) iz.dodaj({ vrsta: "nadaljuj" });
  }
  return { druga, preverjam, nadaljuj };
}

function DrugaAktivna({ druga }: { druga: { id: string; ime: string } }) {
  const B = useB();
  return (
    <div role="alert" className="flex w-full max-w-md flex-col gap-3 rounded-2xl bg-white p-4 text-xl text-gray-900">
      <p>{B.izvedba.zeAktivna(druga.ime)}</p>
      <Link
        href={`/izvedba/${druga.id}`}
        className="flex min-h-14 items-center justify-center rounded-2xl bg-green-700 px-4 text-2xl font-bold text-white active:bg-green-800"
      >
        {B.izvedba.odpri}: {druga.ime}
      </Link>
    </div>
  );
}

function PremorPrekrivalo({ iz, izvedbaId }: { iz: ReturnType<typeof useIzvedba>; izvedbaId: string }) {
  const B = useB();
  const p = iz.stanje.vPavzi!;
  const { druga, preverjam, nadaljuj } = useNadaljuj(iz, izvedbaId);
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-amber-100 p-4 text-center">
      <Coffee size={80} className="text-amber-800" />
      <h1 className="text-4xl font-bold text-amber-950">
        {B.izvedba.vPavzi}
      </h1>
      <p className="font-mono text-6xl font-bold tabular-nums text-amber-950">{formatCas(iz.zdaj - p.zacetek)}</p>
      {druga && <DrugaAktivna druga={druga} />}
      <button
        type="button"
        disabled={preverjam}
        onClick={nadaljuj}
        className="flex min-h-14 w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-green-800 text-3xl font-bold text-white active:bg-green-900"
      >
        <Play size={36} /> {B.izvedba.nadaljuj}
      </button>
      <Link
        href="/"
        className="flex min-h-14 w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-white text-2xl font-bold text-amber-950"
      >
        <ListTodo size={30} /> {B.izvedba.naDrugoNalogo}
      </Link>
    </div>
  );
}

/** Na čakanju: odštevanje, ob koncu zvok in vibracija; vmes lahko greš na drugo nalogo. */
function CakanjePrekrivalo({ iz, izvedbaId, razlog }: { iz: ReturnType<typeof useIzvedba>; izvedbaId: string; razlog: string }) {
  const B = useB();
  const c = iz.stanje.vPavzi!;
  const preostalo = (c.do ?? c.zacetek) - iz.zdaj;
  const poteklo = preostalo <= 0;
  const { druga, preverjam, nadaljuj } = useNadaljuj(iz, izvedbaId);

  useEffect(() => {
    if (!poteklo) return;
    alarm();
    const t = setInterval(alarm, 8000);
    return () => clearInterval(t);
  }, [poteklo]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-4 text-center ${
        poteklo ? "animate-pulse bg-red-600 text-white" : "bg-green-100 text-green-950"
      }`}
    >
      {poteklo ? <BellRing size={80} /> : <Hourglass size={80} className="text-green-800" />}
      <h1 className="text-4xl font-bold">{poteklo ? B.izvedba.cakanjeKoncano : B.izvedba.cakaSe(razlog)}</h1>
      {!poteklo && (
        <p className="font-mono text-6xl font-bold tabular-nums">
          {B.izvedba.preostalo} {formatCas(preostalo)}
        </p>
      )}
      {druga && <DrugaAktivna druga={druga} />}
      <button
        type="button"
        disabled={preverjam}
        onClick={nadaljuj}
        className="flex min-h-14 w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-green-800 text-3xl font-bold text-white active:bg-green-900"
      >
        <Play size={36} /> {B.izvedba.nadaljujZdaj}
      </button>
      {!poteklo && (
        <Link
          href="/moje-naloge"
          className="flex min-h-14 w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-white text-2xl font-bold text-green-950"
        >
          <ListTodo size={30} /> {B.izvedba.drugaNaloga}
        </Link>
      )}
    </div>
  );
}
