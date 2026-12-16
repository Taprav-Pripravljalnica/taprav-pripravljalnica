"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, ChevronRight, Coffee, Hourglass, ListTodo, Play } from "lucide-react";
import { useB } from "@/components/jezik";
import { formatCas, type DogodekVsebina } from "@/lib/izvedba";
import type { Faza } from "@/lib/podatki/tipi";
import { alarm } from "@/lib/alarm";
import { PotisnaObvestila } from "@/components/potisna-obvestila";
import type { useIzvedba } from "./use-izvedba";
import { drugaAktivnaIzvedba } from "../akcije";

/** Med pavzo: čez cel zaslon, en velik gumb za nadaljevanje. */
export function PavzaPrekrivalo({ iz, izvedbaId, razlog, naslednji }: {
  iz: ReturnType<typeof useIzvedba>;
  izvedbaId: string;
  razlog: string;
  naslednji?: { korakSt: number; faza: Faza };
}) {
  const p = iz.stanje.vPavzi!;
  if (p.vrsta === "cakanje") return <CakanjePrekrivalo iz={iz} izvedbaId={izvedbaId} razlog={razlog} naslednji={naslednji} />;
  return <PremorPrekrivalo iz={iz} izvedbaId={izvedbaId} />;
}

/** Nadaljevanje po premoru ali čakanju: najprej preveri, ali medtem teče druga naloga. */
function useNadaljuj(iz: ReturnType<typeof useIzvedba>, izvedbaId: string) {
  const [druga, setDruga] = useState<{ id: string; ime: string } | null>(null);
  const [preverjam, setPreverjam] = useState(false);
  async function nadaljuj(...potem: DogodekVsebina[]) {
    setPreverjam(true);
    // Brez povezave preverjanje ni mogoče; delo mora teči naprej.
    const aktivna = await drugaAktivnaIzvedba(izvedbaId).catch(() => null);
    setPreverjam(false);
    setDruga(aktivna);
    if (!aktivna) iz.dodaj({ vrsta: "nadaljuj" }, ...potem);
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
        onClick={() => nadaljuj()}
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
function CakanjePrekrivalo({ iz, izvedbaId, razlog, naslednji }: Parameters<typeof PavzaPrekrivalo>[0]) {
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
        onClick={() => nadaljuj()}
        className="flex min-h-14 w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-green-800 text-3xl font-bold text-white active:bg-green-900"
      >
        <Play size={36} /> {B.izvedba.nadaljujZdaj}
      </button>
      {!poteklo && naslednji && iz.stanje.status === "delo" && (
        <button
          type="button"
          disabled={preverjam}
          onClick={() => nadaljuj({ vrsta: "zacni_korak", korakSt: naslednji.korakSt, faza: naslednji.faza })}
          className="flex min-h-14 w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-white text-2xl font-bold text-green-950"
        >
          <ChevronRight size={30} /> {B.izvedba.delajNaslednji}
        </button>
      )}
      {!poteklo && (
        <Link
          href="/"
          className="flex min-h-14 w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-white text-2xl font-bold text-green-950"
        >
          <ListTodo size={30} /> {B.izvedba.drugaNaloga}
        </Link>
      )}
      {!poteklo && (
        <PotisnaObvestila className="flex min-h-14 w-full max-w-md items-center justify-center gap-3 rounded-2xl text-xl font-semibold underline" />
      )}
    </div>
  );
}

/** Pas na vrhu, ko se med čakanjem dela naprej: odštevanje, alarm in en dotik nazaj na čakajoči korak. */
export function CakanjeVOzadju({ iz, cakanje, faza, razlog }: {
  iz: ReturnType<typeof useIzvedba>;
  cakanje: { korakSt: number; do: number };
  faza: Faza;
  razlog: string;
}) {
  const B = useB();
  const preostalo = cakanje.do - iz.zdaj;
  const poteklo = preostalo <= 0;

  useEffect(() => {
    if (!poteklo) return;
    alarm();
    const t = setInterval(alarm, 8000);
    return () => clearInterval(t);
  }, [poteklo]);

  function nazaj() {
    const vrni: DogodekVsebina[] = [];
    if (iz.stanje.trenutniKorakSt !== cakanje.korakSt) vrni.push({ vrsta: "zacni_korak", korakSt: cakanje.korakSt, faza });
    // Še ni poteklo: nazaj na zaslon čakanja s preostalim časom.
    if (!poteklo) vrni.push({ vrsta: "na_cakanje", minut: Math.ceil(preostalo / 60_000), razlog });
    iz.dodaj(...vrni);
  }

  return (
    <button
      type="button"
      onClick={nazaj}
      className={`flex min-h-14 shrink-0 items-center justify-center gap-3 px-4 py-2 text-xl font-bold ${
        poteklo ? "animate-pulse bg-red-600 text-white" : "bg-green-100 text-green-950"
      }`}
    >
      {poteklo ? <BellRing size={28} /> : <Hourglass size={28} />}
      <span className="line-clamp-1">{poteklo ? B.izvedba.cakanjeKoncano : razlog}</span>
      {!poteklo && <span className="font-mono tabular-nums">{formatCas(preostalo)}</span>}
    </button>
  );
}
