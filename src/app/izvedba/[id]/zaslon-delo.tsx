"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Hourglass, Moon, PlayCircle, Timer, X } from "lucide-react";
import { useB } from "@/components/jezik";
import { cakanjeVOzadju, formatCas } from "@/lib/izvedba";
import { besediloKoraka, embalazaKoraka, fmt, korakZaDelo, vrsticeKoraka } from "@/lib/preracun";
import { SeSpodaj } from "@/components/se-spodaj";
import { dneviKorakov } from "@/lib/osnutek";
import { lahkoZacne } from "@/lib/meritve";
import { alarm } from "@/lib/alarm";
import type { Skupno } from "./izvedba-zaslon";
import { Dialog, GlavniGumb, Glava, SpodnjaVrstica, UrediGumb } from "./deli";
import { KktVrstica, stanjeKkt, type Kkt } from "./kkt";
import { useBudenZaslon } from "./use-izvedba";

// Zaslon 3: delovni način. Navodilo koraka in seznam z velikimi grami. Zaslon ne ugasne.
export function ZaslonDelo(s: Skupno) {
  const B = useB();
  const router = useRouter();
  useBudenZaslon(true);
  const { iz, koraki, recept, preracun } = s;
  const [preklic, setPreklic] = useState(false);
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
        <b key={j}>{d.vsebina}</b>
      ) : (
        <span key={j}>{d.vsebina}</span>
      ),
    );

  // Naslednji korak: samo naslov (ali prvi stavek)
  const kratko = (t: string) => {
    const v = vrsticeKoraka(t);
    return v.naslov ?? v.vrstice[0] ?? "";
  };
  const trenutni = korakZaDelo(k, recept, preracun);
  const embalazaVzeti = k.kljuc ? embalazaKoraka(recept, preracun, k.kljuc).filter((e) => e.kosi > 0) : [];

  const imaSeznam = trenutni.sestavine.length + embalazaVzeti.length > 0;
  // Dolg seznam na telefonu ima manjše grame, da gre brez drsenja na zaslon.
  const dolgSeznam = trenutni.sestavine.length + embalazaVzeti.length > 6;

  // Dolg prvi stavek ne sme zasesti pol zaslona.
  const dolgoNavodilo = (trenutni.vrstice[0] ?? []).reduce((n, d) => n + d.vsebina.length, 0) > 90;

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
      <Glava s={s} napredek={{ i, n: koraki.length }} />

      <main ref={vsebina} className={`flex flex-1 flex-col overflow-y-auto pr-7 pl-5 md:gap-5 md:px-10 md:py-6 ${dolgSeznam ? "gap-3 py-2" : "gap-5 py-4"}`}>
        {/* na vrhu, da ga opazi, kdor je med delom ugotovil, da dela ne rabi */}
        <button
          type="button"
          onClick={() => setPreklic(true)}
          className="flex min-h-14 shrink-0 items-center gap-2 self-start rounded-xl border border-gray-300 px-4 text-lg font-semibold text-red-800 active:bg-red-50"
        >
          <X size={22} /> {B.izvedba.preklici}
        </button>
        <div className={`flex flex-col md:gap-5 ${dolgSeznam ? "gap-3" : "gap-5"} ${imaSeznam ? "lg:grid lg:grid-cols-[1fr_1.3fr] lg:items-start lg:gap-16" : ""}`}>
          <section className="flex flex-col gap-4">
            <div className={`flex flex-col md:gap-3 ${dolgSeznam ? "gap-1" : "gap-3"}`}>
              <p className="text-lg text-gray-600">
                {B.izvedba.korak(i + 1, koraki.length)}
                {trenutni.naslov && `, ${trenutni.naslov.toLowerCase()}`}
              </p>
              {trenutni.vrstice.map((v, j) =>
                j === 0 ? (
                  <h1 key={j} className={`leading-tight font-bold text-pretty break-words ${dolgoNavodilo ? "text-xl md:text-3xl" : dolgSeznam ? "text-2xl md:text-navodilo" : "text-navodilo"}`}>
                    {v.map((d, x) => (
                      <span key={x} className={d.tip === "vrednost" ? "text-green-800" : undefined}>
                        {d.vsebina}
                      </span>
                    ))}
                  </h1>
                ) : (
                  <p key={j} className={`leading-snug break-words md:text-2xl ${dolgSeznam ? "text-lg" : "text-xl"}`}>
                    {v.map((d, x) => (d.tip === "vrednost" ? <b key={x}>{d.vsebina}</b> : <span key={x}>{d.vsebina}</span>))}
                  </p>
                ),
              )}
            </div>
            {cakanje && !zeCakal ? (
              <button
                type="button"
                onClick={() => iz.dodaj({ vrsta: "na_cakanje", minut: Math.max(1, Math.round(cakanje)), razlog: besediloKoraka(k.besedilo, recept, preracun).map((d) => d.vsebina).join("").slice(0, 100) })}
                className={gumbKoraka}
              >
                <Hourglass size={28} className="shrink-0" /> {B.izvedba.postaviNaCakanje} ({cakanje} min)
              </button>
            ) : k.timerMin && !cakanje ? (
              <KorakTimer s={s} korakSt={k.korakSt} minut={k.timerMin} />
            ) : null}
            {k.videoUrl && (
              <a
                href={k.videoUrl}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-14 items-center gap-2 self-start text-lg font-semibold text-green-900 underline"
              >
                <PlayCircle size={28} /> {B.recepti.video}
              </a>
            )}
          </section>

          {imaSeznam && (
            <ul className="divide-y divide-gray-300 border-y border-gray-300 lg:border-t-0">
              {trenutni.sestavine.map((x) => (
                <Kolicina
                  key={x.kljuc}
                  ime={x.ime}
                  vrednost={x.manjka ? <span className="text-xl text-amber-900 md:text-2xl">{B.splosno.niKolicine}</span> : fmt(x.g)}
                  enota={x.manjka ? "" : x.enota === "kos" ? B.splosno.kos : "g"}
                  dolg={dolgSeznam}
                />
              ))}
              {embalazaVzeti.map((x) => (
                <Kolicina key={x.kljuc} ime={x.ime} vrednost={fmt(x.kosi)} enota="×" dolg={dolgSeznam} />
              ))}
            </ul>
          )}
        </div>

        {kkt.length > 0 && (
          <div className="flex flex-col gap-3">
            {kkt.map((x) => (
              <KktVrstica key={`${x.korakSt}:${x.kktSt}`} iz={iz} kkt={x} />
            ))}
          </div>
        )}
        <SeSpodaj key={k.korakSt} />

        {vzporedni.length > 0 && (
          <div className="rounded-3xl bg-green-100 p-4 text-lg">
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

        {naslednji && (
          <div className="text-lg text-gray-600">
            <p>{B.izvedba.potem}</p>
            <p className="line-clamp-2">{besedilo(kratko(naslednji.besedilo))}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2 empty:hidden">
          <UrediGumb s={s} />
        </div>
      </main>

      <SpodnjaVrstica s={s} vDelu>
        <div className="flex flex-1 basis-full gap-2 sm:basis-0">
          {i > 0 && <Nazaj s={s} korak={koraki[i - 1]} majhen />}
          <GlavniGumb onClick={naprej}>
            {konecDneva ? B.izvedba.zaDanesKoncano : naslednji ? B.izvedba.naprej : B.izvedba.zakljuci}{" "}
            {konecDneva ? <Moon size={28} /> : <ChevronRight size={32} />}
          </GlavniGumb>
        </div>
      </SpodnjaVrstica>

      {preklic && (
        <Dialog naslov={B.izvedba.preklici} zapri={() => setPreklic(false)}>
          <p className="text-xl">{B.izvedba.preklicVprasanje}</p>
          <div className="flex flex-row-reverse gap-2">
            <button
              type="button"
              onClick={() => iz.dodaj({ vrsta: "preklici" })}
              className="min-h-14 flex-1 rounded-xl bg-red-700 px-8 text-xl font-bold text-white md:flex-none"
            >
              {B.izvedba.da}
            </button>
            <button
              type="button"
              onClick={() => setPreklic(false)}
              className="min-h-14 flex-1 rounded-xl bg-gray-200 px-8 text-xl font-bold md:flex-none"
            >
              {B.izvedba.ne}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

const gumbKoraka =
  "flex min-h-16 items-center justify-center gap-3 rounded-2xl border-2 border-green-800 bg-white px-2 text-lg font-bold text-green-900 active:bg-green-100 md:text-xl";

/** Vrstica seznama: ime levo, velika količina desno v ravni liniji. */
function Kolicina({ ime, vrednost, enota, dolg }: { ime: string; vrednost: React.ReactNode; enota: string; dolg: boolean }) {
  return (
    <li className="flex items-baseline justify-between gap-4 py-0.5">
      <span className="min-w-0 text-xl break-words md:text-2xl">{ime}</span>
      <b className={`shrink-0 whitespace-nowrap tabular-nums md:leading-tight ${dolg ? "text-3xl leading-none md:text-navodilo" : "text-grami leading-tight"}`}>
        {vrednost}
        <span className="inline-block w-6 text-right text-xl font-normal md:w-9 md:text-2xl">{enota}</span>
      </b>
    </li>
  );
}

/** Vrnitev na prejšnji korak (po nesreči preskočen): v dnevnik se zapiše nov začetek, nič se ne briše. */
export function Nazaj({ s, korak, majhen }: { s: Skupno; korak: Skupno["koraki"][number]; majhen?: boolean }) {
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
      aria-label={majhen ? B.izvedba.korakNazaj : undefined}
      className={`flex shrink-0 items-center gap-1 bg-gray-200 text-lg font-semibold active:bg-gray-300 ${majhen ? "min-h-16 w-16 justify-center rounded-2xl" : "min-h-14 rounded-xl pr-4 pl-2"}`}
    >
      <ChevronLeft size={majhen ? 32 : 24} /> {!majhen && B.izvedba.korakNazaj}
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
        className={gumbKoraka}
      >
        <Timer size={28} className="shrink-0" /> {B.izvedba.timerZazeni(minut)}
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
        className="min-h-14 rounded-xl bg-white px-4 text-lg font-semibold text-gray-900"
      >
        {B.izvedba.timerUstavi}
      </button>
    </div>
  );
}

