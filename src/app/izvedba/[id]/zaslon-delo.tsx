"use client";

import { useEffect, useRef } from "react";
import { Check, ChevronRight, PlayCircle, Timer } from "lucide-react";
import { B } from "@/lib/besedila";
import { formatCas } from "@/lib/izvedba";
import { besediloKoraka } from "@/lib/preracun";
import type { Skupno } from "./izvedba-zaslon";
import { GlavniGumb, Glava, Kljukica, SpodnjaVrstica } from "./deli";
import { useBudenZaslon } from "./use-izvedba";

// Zaslon 3: delovni način. Trenutni korak čez večino zaslona, prejšnji zgoraj
// zatemnjeni, naslednja dva spodaj bleda. Zaslon ne ugasne.
export function ZaslonDelo(s: Skupno) {
  useBudenZaslon(true);
  const { iz, koraki, recept, preracun } = s;
  const i = Math.max(0, koraki.findIndex((k) => k.korakSt === iz.stanje.trenutniKorakSt));
  const k = koraki[i];
  const naslednji = koraki[i + 1];
  const kktKljuci = k ? k.kkt.map((_, j) => `k${k.korakSt}:kkt:${j}`) : [];
  const kktOk = kktKljuci.every((x) => iz.kljukice[x]);

  // Ob menjavi koraka skoči na vrh
  const vsebina = useRef<HTMLElement>(null);
  useEffect(() => {
    vsebina.current?.scrollTo({ top: 0 });
  }, [i]);

  if (!k) return null;

  const besedilo = (t: string) =>
    besediloKoraka(t, recept, preracun).map((d, j) =>
      d.tip === "vrednost" ? (
        <b key={j} className="text-green-900">
          {d.vsebina}
        </b>
      ) : (
        <span key={j}>{d.vsebina}</span>
      ),
    );

  function naprej() {
    iz.dodaj(
      { vrsta: "koncaj_korak", korakSt: k.korakSt, kkt: k.kkt },
      naslednji
        ? { vrsta: "zacni_korak", korakSt: naslednji.korakSt, faza: naslednji.faza }
        : { vrsta: "zakljucek" },
    );
  }

  return (
    <div className="flex h-dvh flex-col">
      <Glava s={s} faza={B.recepti.faze[k.faza]} desno={` · ${B.izvedba.korak(i + 1, koraki.length)}`} />

      <main ref={vsebina} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        {/* Prejšnji koraki: zatemnjeni in odkljukani */}
        {koraki.slice(Math.max(0, i - 2), i).map((p) => (
          <p key={p.korakSt} className="flex items-start gap-2 text-lg text-gray-400 line-clamp-2">
            <Check size={22} className="mt-1 shrink-0 text-green-600" />
            <span>{besedilo(p.besedilo)}</span>
          </p>
        ))}

        {/* Trenutni korak */}
        <section className="flex flex-col gap-4 rounded-2xl border-4 border-green-800 p-4">
          <p className="text-[32px] leading-snug font-semibold md:text-[40px]">{besedilo(k.besedilo)}</p>
          {k.timerMin ? <KorakTimer s={s} korakSt={k.korakSt} minut={k.timerMin} /> : null}
          {k.videoUrl && (
            <a
              href={k.videoUrl}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-14 items-center gap-2 text-xl font-semibold text-green-900 underline"
            >
              <PlayCircle size={28} /> {B.recepti.video}
            </a>
          )}
          {k.kkt.map((t, j) => (
            <Kljukica
              key={j}
              velika
              oznacena={!!iz.kljukice[kktKljuci[j]]}
              onChange={(v) => iz.nastaviKljukico(kktKljuci[j], v)}
            >
              <span className="font-bold text-green-900">{B.recepti.kkt}:</span> {t}
            </Kljukica>
          ))}
        </section>

        {/* Naslednja koraka: manjša in bleda */}
        {koraki.slice(i + 1, i + 3).map((n, j) => (
          <p key={n.korakSt} className={`text-xl ${j === 0 ? "text-gray-500" : "text-gray-400"}`}>
            <span className="font-bold">{i + 2 + j}.</span> {besedilo(n.besedilo)}
          </p>
        ))}
      </main>

      <SpodnjaVrstica s={s}>
        <GlavniGumb onClick={naprej} disabled={!kktOk}>
          {naslednji ? B.izvedba.naprej : B.izvedba.zakljuci} <ChevronRight size={32} />
        </GlavniGumb>
      </SpodnjaVrstica>
    </div>
  );
}

/** Timer koraka (npr. hlajenje 30 min): ob koncu zvok in vibracija. */
function KorakTimer({ s, korakSt, minut }: { s: Skupno; korakSt: number; minut: number }) {
  const kljuc = `timer:${korakSt}`;
  const zacetek = s.iz.timerji[kljuc];
  const preostalo = zacetek ? zacetek + minut * 60_000 - s.iz.zdaj : null;
  const poteklo = preostalo !== null && preostalo <= 0;

  useEffect(() => {
    if (!poteklo) return;
    navigator.vibrate?.([400, 200, 400, 200, 400]);
    pisk();
    const t = setInterval(pisk, 4000);
    return () => clearInterval(t);
  }, [poteklo]);

  if (!zacetek) {
    return (
      <button
        type="button"
        onClick={() => s.iz.nastaviTimer(kljuc, s.iz.zdaj)}
        className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-blue-700 text-2xl font-bold text-white active:bg-blue-800"
      >
        <Timer size={30} /> {B.izvedba.timerZazeni(minut)}
      </button>
    );
  }
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 ${
        poteklo ? "animate-pulse bg-red-600 text-white" : "bg-blue-100 text-blue-950"
      }`}
    >
      <span className="font-mono text-5xl font-bold tabular-nums">
        {poteklo ? B.izvedba.timerKonec : formatCas(preostalo!)}
      </span>
      <button
        type="button"
        onClick={() => s.iz.nastaviTimer(kljuc, null)}
        className="min-h-14 rounded-xl bg-white/80 px-4 text-lg font-semibold text-gray-900"
      >
        {B.izvedba.timerUstavi}
      </button>
    </div>
  );
}

function pisk() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    o.connect(g);
    g.connect(ctx.destination);
    g.gain.setValueAtTime(0.4, ctx.currentTime);
    o.start();
    o.stop(ctx.currentTime + 0.6);
    o.onended = () => ctx.close();
  } catch {
    /* brez zvoka */
  }
}
