"use client";

import { useEffect, useRef } from "react";
import { Check, ChevronRight, Hourglass, PlayCircle, Timer } from "lucide-react";
import { useB } from "@/components/jezik";
import { formatCas } from "@/lib/izvedba";
import { besediloKoraka } from "@/lib/preracun";
import { lahkoZacne } from "@/lib/meritve";
import { alarm } from "@/lib/alarm";
import type { Skupno } from "./izvedba-zaslon";
import { GlavniGumb, Glava, SpodnjaVrstica } from "./deli";
import { KktVrstica, stanjeKkt, type Kkt } from "./kkt";
import { useBudenZaslon } from "./use-izvedba";

// Zaslon 3: delovni način. Trenutni korak čez večino zaslona, prejšnji zgoraj
// zatemnjeni, naslednja dva spodaj bleda. Zaslon ne ugasne.
export function ZaslonDelo(s: Skupno) {
  const B = useB();
  useBudenZaslon(true);
  const { iz, koraki, recept, preracun } = s;
  const i = Math.max(0, koraki.findIndex((k) => k.korakSt === iz.stanje.trenutniKorakSt));
  const k = koraki[i];
  const naslednji = koraki[i + 1];
  const kkt: Kkt[] = k
    ? k.kkt.map((besedilo, kktSt) => ({ korakSt: k.korakSt, kktSt, besedilo, meja: k.kktMeje?.[kktSt] ?? null }))
    : [];
  const stanja = kkt.map((x) => stanjeKkt(iz, x));
  // Edina KKT v koraku: potrdi jo glavni gumb z njenim besedilom (en klik)
  const edina = stanja.length === 1 && !stanja[0].odstopanje ? stanja[0] : null;
  const kktOk = edina ? edina.vMejah : stanja.every((x) => x.potrjena);

  // Ob menjavi koraka skoči na vrh
  const vsebina = useRef<HTMLElement>(null);
  const prikazan = useRef(0);
  useEffect(() => {
    vsebina.current?.scrollTo({ top: 0 });
    prikazan.current = performance.now();
  }, [i]);

  if (!k) return null;

  // Čakanje, med katerim se lahko dela drug izdelek: en klik postavi nalogo na čakanje.
  const zacetekKoraka = iz.stanje.koraki.findLast((x) => x.korakSt === k.korakSt)?.zacetek ?? 0;
  const zeCakal = iz.stanje.pavze.some((x) => x.vrsta === "cakanje" && x.zacetek >= zacetekKoraka);
  const cakanje = k.tip === "cakanje" && k.vzporedno?.includes("drugi") && k.timerMin ? k.timerMin : null;
  const vzporedni = lahkoZacne(koraki, i);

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

  function naprej(e: React.MouseEvent) {
    // Dvojni dotik ne sme potrditi KKT naslednjega koraka (gumb je na istem mestu)
    if (e.timeStamp - prikazan.current < 700) return;
    iz.dodaj(
      { vrsta: "koncaj_korak", korakSt: k.korakSt, kkt: stanja.map((x) => x.zapis) },
      naslednji
        ? { vrsta: "zacni_korak", korakSt: naslednji.korakSt, faza: naslednji.faza }
        : { vrsta: "zakljucek" },
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
          {cakanje && !zeCakal ? (
            <button
              type="button"
              onClick={() => iz.dodaj({ vrsta: "na_cakanje", minut: Math.max(1, Math.round(cakanje)), razlog: besediloKoraka(k.besedilo, recept, preracun).map((d) => d.vsebina).join("").slice(0, 40) })}
              className="flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-green-700 text-2xl font-bold text-white active:bg-green-800"
            >
              <Hourglass size={30} /> {B.izvedba.postaviNaCakanje} ({cakanje} min)
            </button>
          ) : k.timerMin && !cakanje ? (
            <KorakTimer s={s} korakSt={k.korakSt} minut={k.timerMin} />
          ) : null}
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
          {kkt.map((x) => (
            <KktVrstica key={`${x.korakSt}:${x.kktSt}`} iz={iz} kkt={x} brezKljukice={kkt.length === 1} />
          ))}
        </section>

        {vzporedni.length > 0 && (
          <div className="rounded-2xl bg-green-100 p-4 text-xl text-green-950">
            <p className="font-bold">{B.izvedba.lahkoZacnes}</p>
            <ul>
              {vzporedni.map((n) => (
                <li key={n.korakSt}>
                  {koraki.indexOf(n) + 1}. {besedilo(n.besedilo)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Naslednja koraka: manjša in bleda */}
        {koraki.slice(i + 1, i + 3).map((n, j) => (
          <p key={n.korakSt} className={`text-xl ${j === 0 ? "text-gray-500" : "text-gray-400"}`}>
            <span className="font-bold">{i + 2 + j}.</span> {besedilo(n.besedilo)}
          </p>
        ))}
      </main>

      <SpodnjaVrstica s={s}>
        <GlavniGumb onClick={naprej} disabled={!kktOk}>
          {edina ? (
            <span className="min-w-0 py-2 text-xl leading-tight break-words">
              ✓ {edina.zapis} → {(naslednji ? B.izvedba.naprej : B.izvedba.zakljuci).toLocaleLowerCase()}
            </span>
          ) : (
            <>
              {naslednji ? B.izvedba.naprej : B.izvedba.zakljuci} <ChevronRight size={32} />
            </>
          )}
        </GlavniGumb>
      </SpodnjaVrstica>
    </div>
  );
}

/** Timer koraka (npr. hlajenje 30 min): ob koncu zvok in vibracija. */
function KorakTimer({ s, korakSt, minut }: { s: Skupno; korakSt: number; minut: number }) {
  const B = useB();
  const kljuc = `timer:${korakSt}`;
  const zacetek = s.iz.timerji[kljuc];
  const preostalo = zacetek ? zacetek + minut * 60_000 - s.iz.zdaj : null;
  const poteklo = preostalo !== null && preostalo <= 0;

  useEffect(() => {
    if (!poteklo) return;
    alarm();
    const t = setInterval(alarm, 4000);
    return () => clearInterval(t);
  }, [poteklo]);

  if (!zacetek) {
    return (
      <button
        type="button"
        onClick={() => s.iz.nastaviTimer(kljuc, s.iz.zdaj)}
        className="flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-green-700 text-2xl font-bold text-white active:bg-green-800"
      >
        <Timer size={30} /> {B.izvedba.timerZazeni(minut)}
      </button>
    );
  }
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 ${
        poteklo ? "animate-pulse bg-red-600 text-white" : "bg-green-100 text-green-950"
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

