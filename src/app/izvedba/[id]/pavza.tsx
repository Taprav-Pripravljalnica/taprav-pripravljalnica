"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, Coffee, Hourglass, ListTodo, Play } from "lucide-react";
import { useB } from "@/components/jezik";
import { formatCas, type VrstaPavze } from "@/lib/izvedba";
import { Stevec } from "@/components/stevec";
import { alarm } from "@/lib/alarm";
import type { useIzvedba } from "./use-izvedba";
import type { Skupno } from "./izvedba-zaslon";
import { Dialog } from "./deli";

const VRSTE: VrstaPavze[] = ["malica", "pavza", "drugo"];
const HITRE_MINUTE = [10, 15, 30, 60];

/** Izbira: pavza (malica, pavza, drugo) ali »Na čakanje« s timerjem. */
export function IzbiraPavze({ s, zapri }: { s: Skupno; zapri: () => void }) {
  const B = useB();
  const korak = s.koraki.find((k) => k.korakSt === s.iz.stanje.trenutniKorakSt);
  const [cakanje, setCakanje] = useState(false);
  const [minut, setMinut] = useState(korak?.timerMin ?? 30);
  const [razlog, setRazlog] = useState("");

  if (cakanje) {
    return (
      <Dialog naslov={B.izvedba.naCakanjeNaslov} zapri={zapri}>
        <p className="text-lg text-gray-700">{B.izvedba.naCakanjePojasnilo}</p>
        <div className="flex flex-wrap gap-2">
          {HITRE_MINUTE.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMinut(m)}
              className={`min-h-14 min-w-16 rounded-xl px-3 text-xl font-bold ${minut === m ? "bg-blue-700 text-white" : "bg-gray-200"}`}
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
          className="h-14 rounded-xl border-2 border-gray-400 px-3 text-xl"
        />
        <button
          type="button"
          disabled={!(minut >= 1)}
          onClick={() => {
            s.iz.dodaj({ vrsta: "na_cakanje", minut: Math.round(minut), razlog: razlog.trim() });
            zapri();
          }}
          className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-blue-700 text-2xl font-bold text-white active:bg-blue-800 disabled:opacity-40"
        >
          <Hourglass size={30} /> {B.izvedba.postaviNaCakanje}
        </button>
      </Dialog>
    );
  }

  return (
    <Dialog naslov={B.izvedba.izberiPavzo} zapri={zapri}>
      <div className="grid gap-3">
        {VRSTE.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => {
              s.iz.dodaj({ vrsta: "pavza", tip: v });
              zapri();
            }}
            className="flex min-h-16 items-center gap-3 rounded-2xl bg-amber-100 px-5 text-2xl font-bold text-amber-950 active:bg-amber-200"
          >
            <Coffee size={30} /> {B.izvedba.vrstePavze[v]}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setCakanje(true)}
          className="flex min-h-16 items-center gap-3 rounded-2xl bg-blue-100 px-5 text-2xl font-bold text-blue-950 active:bg-blue-200"
        >
          <Hourglass size={30} /> {B.izvedba.naCakanje}
        </button>
      </div>
    </Dialog>
  );
}

/** Med pavzo: čez cel zaslon, en velik gumb za nadaljevanje. */
export function PavzaPrekrivalo({ iz }: { iz: ReturnType<typeof useIzvedba> }) {
  const B = useB();
  const p = iz.stanje.vPavzi!;
  if (p.vrsta === "cakanje") return <CakanjePrekrivalo iz={iz} />;
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-amber-100 p-6 text-center">
      <Coffee size={80} className="text-amber-800" />
      <h1 className="text-4xl font-bold text-amber-950">
        {B.izvedba.vPavzi}: {B.izvedba.vrstePavze[p.vrsta]}
      </h1>
      <p className="font-mono text-6xl font-bold tabular-nums text-amber-950">{formatCas(iz.zdaj - p.zacetek)}</p>
      <button
        type="button"
        onClick={() => iz.dodaj({ vrsta: "nadaljuj" })}
        className="flex min-h-20 w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-green-800 text-3xl font-bold text-white active:bg-green-900"
      >
        <Play size={36} /> {B.izvedba.nadaljuj}
      </button>
    </div>
  );
}

/** Na čakanju: odštevanje, ob koncu zvok in vibracija; vmes lahko greš na drugo nalogo. */
function CakanjePrekrivalo({ iz }: { iz: ReturnType<typeof useIzvedba> }) {
  const B = useB();
  const c = iz.stanje.vPavzi!;
  const preostalo = (c.do ?? c.zacetek) - iz.zdaj;
  const poteklo = preostalo <= 0;

  useEffect(() => {
    if (!poteklo) return;
    alarm();
    const t = setInterval(alarm, 8000);
    return () => clearInterval(t);
  }, [poteklo]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 p-6 text-center ${
        poteklo ? "animate-pulse bg-red-600 text-white" : "bg-blue-100 text-blue-950"
      }`}
    >
      {poteklo ? <BellRing size={80} /> : <Hourglass size={80} className="text-blue-800" />}
      <h1 className="text-4xl font-bold">{poteklo ? B.izvedba.cakanjeKoncano : B.izvedba.cakaSe(c.razlog ?? "")}</h1>
      {!poteklo && (
        <p className="font-mono text-6xl font-bold tabular-nums">
          {B.izvedba.preostalo} {formatCas(preostalo)}
        </p>
      )}
      <button
        type="button"
        onClick={() => iz.dodaj({ vrsta: "nadaljuj" })}
        className="flex min-h-20 w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-green-800 text-3xl font-bold text-white active:bg-green-900"
      >
        <Play size={36} /> {B.izvedba.nadaljujZdaj}
      </button>
      {!poteklo && (
        <Link
          href="/moje-naloge"
          className="flex min-h-16 w-full max-w-md items-center justify-center gap-3 rounded-2xl bg-white text-2xl font-bold text-blue-950"
        >
          <ListTodo size={30} /> {B.izvedba.drugaNaloga}
        </Link>
      )}
    </div>
  );
}
