"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Hourglass, Moon, PlayCircle, Timer } from "lucide-react";
import { useB } from "@/components/jezik";
import { cakanjeVOzadju, formatCas } from "@/lib/izvedba";
import { besediloKoraka, embalazaKoraka, fmt, sestavineKoraka, vrsticeKoraka } from "@/lib/preracun";
import { dneviKorakov } from "@/lib/osnutek";
import { lahkoZacne } from "@/lib/meritve";
import { alarm } from "@/lib/alarm";
import type { Skupno } from "./izvedba-zaslon";
import { GlavniGumb, Glava, SpodnjaVrstica } from "./deli";
import { KktVrstica, stanjeKkt, type Kkt } from "./kkt";
import { useBudenZaslon } from "./use-izvedba";

// Zaslon 3: delovni način. Trenutni korak čez večino zaslona, naslednja dva
// spodaj bleda. Zaslon ne ugasne.
export function ZaslonDelo(s: Skupno) {
  const B = useB();
  const router = useRouter();
  useBudenZaslon(true);
  const { iz, koraki, recept, preracun } = s;
  const i = Math.max(0, koraki.findIndex((k) => k.korakSt === iz.stanje.trenutniKorakSt));
  const k = koraki[i];
  const naslednji = koraki[i + 1];
  const kkt: Kkt[] = k
    ? k.kkt.map((besedilo, kktSt) => ({ korakSt: k.korakSt, kktSt, besedilo, meja: k.kktMeje?.[kktSt] ?? null }))
    : [];
  // Ob menjavi koraka skoči na vrh
  const vsebina = useRef<HTMLElement>(null);
  const prikazan = useRef(0);
  useEffect(() => {
    vsebina.current?.scrollTo({ top: 0 });
    prikazan.current = performance.now();
  }, [i]);

  if (!k) return null;

  // Čakanje, med katerim se lahko dela drug izdelek (ali v tem receptu ni kaj drugega): en klik postavi nalogo na čakanje.
  const zacetekKoraka = iz.stanje.koraki.findLast((x) => x.korakSt === k.korakSt)?.zacetek ?? 0;
  // Tudi čakanje v ozadju (po vrnitvi na ta korak): ne ponujaj ga znova.
  const zeCakal =
    iz.stanje.pavze.some((x) => x.vrsta === "cakanje" && x.zacetek >= zacetekKoraka) ||
    cakanjeVOzadju(iz.stanje, 0)?.korakSt === k.korakSt; // 0 = tudi že poteklo
  const vzporedni = lahkoZacne(koraki, i);
  // Naslednji korak je na vrsti šele drug dan (recept.koraki je cel seznam, zato velja tudi ob izpuščenih korakih).
  const dnevi = dneviKorakov(recept.koraki);
  const konecDneva = !!naslednji && dnevi[naslednji.korakSt] > dnevi[k.korakSt];
  // Strežnik sprejme največ 24 ur; daljši zapis bi ustavil shranjevanje.
  const cakanje = k.tip === "cakanje" && k.timerMin && (k.vzporedno?.includes("drugi") || !vzporedni.length) ? Math.min(k.timerMin, 24 * 60) : null;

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

  // Naslednja koraka: samo naslov (ali prvi stavek)
  const kratko = (t: string) => {
    const v = vrsticeKoraka(t);
    return v.naslov ?? v.vrstice[0] ?? "";
  };
  const trenutni = vrsticeKoraka(k.besedilo);
  const zaVzeti = k.kljuc ? sestavineKoraka(recept, preracun, k.kljuc) : [];
  const embalazaVzeti = k.kljuc ? embalazaKoraka(recept, preracun, k.kljuc).filter((e) => e.kosi > 0) : [];

  function naprej(e: React.MouseEvent) {
    // Dvojni dotik ne sme potrditi KKT naslednjega koraka (gumb je na istem mestu)
    if (e.timeStamp - prikazan.current < 700) return;
    iz.dodaj(
      { vrsta: "koncaj_korak", korakSt: k.korakSt, kkt: kkt.map((x) => stanjeKkt(iz, x).zapis) },
      naslednji
        ? { vrsta: "zacni_korak", korakSt: naslednji.korakSt, faza: naslednji.faza }
        : { vrsta: "zakljucek" },
      // čas se ustavi, naslednji dan nadaljuje kdorkoli iz plana
      ...(konecDneva ? [{ vrsta: "pavza", tip: "pavza" } as const] : []),
    );
    if (konecDneva) router.push("/");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Glava s={s} faza={B.recepti.faze[k.faza]} desno={` · ${B.izvedba.korak(i + 1, koraki.length)}`} />

      <main ref={vsebina} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        {i > 0 && <Nazaj s={s} korak={koraki[i - 1]} />}

        {/* Trenutni korak */}
        <section className="flex flex-col gap-4 rounded-2xl border-4 border-green-800 p-4">
          <div className="flex flex-col gap-3 text-[24px] leading-snug font-semibold md:text-[40px]">
            {trenutni.naslov && <h2 className="font-bold text-green-900">{trenutni.naslov}</h2>}
            {trenutni.vrstice.map((v, j) => (
              <p key={j}>{besedilo(v)}</p>
            ))}
          </div>
          {(zaVzeti.length > 0 || embalazaVzeti.length > 0) && (
            <div className="rounded-2xl bg-green-100 p-4 text-xl text-green-950">
              <p className="font-bold">{B.izvedba.vzemi}</p>
              <ul className="divide-y divide-green-200">
                {zaVzeti.map((x) => (
                  <li key={x.kljuc} className="flex justify-between gap-3 py-1">
                    <span>{x.ime}</span>
                    <b className="tabular-nums">{fmt(x.g)} {x.enota === "kos" ? B.splosno.kos : "g"}</b>
                  </li>
                ))}
                {embalazaVzeti.map((x) => (
                  <li key={x.kljuc} className="flex justify-between gap-3 py-1">
                    <span>{x.ime}</span>
                    <b className="tabular-nums">{fmt(x.kosi)} ×</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {cakanje && !zeCakal ? (
            <button
              type="button"
              onClick={() => iz.dodaj({ vrsta: "na_cakanje", minut: Math.max(1, Math.round(cakanje)), razlog: besediloKoraka(k.besedilo, recept, preracun).map((d) => d.vsebina).join("").slice(0, 100) })}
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
            <KktVrstica key={`${x.korakSt}:${x.kktSt}`} iz={iz} kkt={x} />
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
          <p key={n.korakSt} className={`line-clamp-2 text-xl ${j === 0 ? "text-gray-500" : "text-gray-400"}`}>
            <span className="font-bold">{i + 2 + j}.</span> {besedilo(kratko(n.besedilo))}
          </p>
        ))}
      </main>

      <SpodnjaVrstica s={s} vDelu>
        <GlavniGumb onClick={naprej}>
          {konecDneva ? B.izvedba.zaDanesKoncano : naslednji ? B.izvedba.naprej : B.izvedba.zakljuci}{" "}
          {konecDneva ? <Moon size={28} /> : <ChevronRight size={32} />}
        </GlavniGumb>
      </SpodnjaVrstica>
    </div>
  );
}

/** Vrnitev na prejšnji korak (po nesreči preskočen): v dnevnik se zapiše nov začetek, nič se ne briše. */
export function Nazaj({ s, korak }: { s: Skupno; korak: Skupno["koraki"][number] }) {
  const B = useB();
  // Dvojni dotik ne sme iti dva koraka nazaj (gumb ostane na istem mestu)
  const prikazan = useRef(0);
  useEffect(() => {
    prikazan.current = performance.now();
  }, [korak.korakSt]);
  return (
    <button
      type="button"
      onClick={(e) => e.timeStamp - prikazan.current >= 700 && s.iz.dodaj({ vrsta: "zacni_korak", korakSt: korak.korakSt, faza: korak.faza })}
      className="flex min-h-14 shrink-0 items-center gap-1 self-start rounded-xl bg-gray-200 px-4 text-lg font-semibold active:bg-gray-300"
    >
      <ChevronLeft size={24} /> {B.izvedba.korakNazaj}
    </button>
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

