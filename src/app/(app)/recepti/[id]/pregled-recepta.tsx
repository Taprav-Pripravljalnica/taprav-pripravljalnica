"use client";

import { useMemo, useState, useTransition } from "react";
import { CheckCircle2, Clock, Moon, Pencil, Play, PlayCircle, X } from "lucide-react";
import { useB } from "@/components/jezik";
import type { Recept } from "@/lib/podatki/tipi";
import type { PodatkiStroska } from "@/lib/stroski-streznik";
import { izracunajStrosek } from "@/lib/strosek";
import { standardIzvedbe } from "@/lib/standard";
import { opisMeje } from "@/lib/kkt";
import { brezDvojnikov, aktivniKoraki, besediloKoraka, fmt, preracunaj, privzetoNarocilo, type Narocilo } from "@/lib/preracun";
import type { NarociloKolicine } from "@/lib/podatki/tipi";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { IzbiraKolicine } from "@/components/izbira-kolicine";
import { zacniPripravo } from "@/app/izvedba/akcije";
import { useRouter } from "next/navigation";
import { aktivnostReceptaAkcija, privzetaKolicinaAkcija } from "../akcije";
import { Urejevalnik, type PodatkiUrejanja, type Sklop } from "../urejevalnik";

/** `urejanje` (samo admin): izvirni slovenski recept in šifranti; brez njega je stran samo za branje. */
export function PregledRecepta({
  recept: r,
  zacetna,
  imaPrivzeto,
  strosek,
  urejanje,
  zaloga,
  children,
}: {
  recept: Recept;
  zacetna: NarociloKolicine | null;
  imaPrivzeto: boolean;
  strosek: PodatkiStroska | null;
  urejanje: (PodatkiUrejanja & { recept: Recept }) | null;
  /** Kartice ciljne zaloge (samo admin). */
  zaloga?: React.ReactNode;
  /** Pod vsebino recepta (povezave za admina). */
  children?: React.ReactNode;
}) {
  const B = useB();
  const [poteka, zacni] = useTransition();
  const router = useRouter();
  const [napakaAktivnosti, setNapakaAktivnosti] = useState<string | null>(null);
  const [napakaZacetka, setNapakaZacetka] = useState<string | null>(null);
  const [okno, setOkno] = useState<{ sklop: Sklop; vrstica?: number; naslov: string } | null>(null);
  const uredi = (x: Sklop) => (urejanje ? () => setOkno({ sklop: x, naslov: naslovi[x] }) : undefined);
  const urediVrstico = (x: Sklop, vrstica: number, naslov: string) => (urejanje ? () => setOkno({ sklop: x, vrstica, naslov }) : undefined);
  const naslovi: Record<Sklop, string> = {
    osnovno: B.urejevalnik.osnovno,
    sestavine: B.recepti.sestavine,
    pripomocki: B.recepti.pripomocki,
    kktPred: B.recepti.kktPred,
    embalaza: B.recepti.embalaza,
    koraki: B.recepti.koraki,
  };
  // Količina, ki da 0 (npr. v receptu je zamenjana embalaža), ne velja.
  const [narocilo, setNarocilo] = useState<Narocilo>(() => (zacetna && preracunaj(r, zacetna).skupajG > 0 ? zacetna : privzetoNarocilo(r)));
  const [kolicinaShranjena, setKolicinaShranjena] = useState(false);
  const shraniKolicino = (n: Narocilo | null) =>
    zacni(async () => {
      const x = await privzetaKolicinaAkcija(r.id, n);
      setNapakaAktivnosti(x.ok ? null : x.napake.join(" "));
      setKolicinaShranjena(x.ok && !!n);
      if (x.ok) router.refresh();
    });
  const p = useMemo(() => preracunaj(r, narocilo), [r, narocilo]);
  const koraki = aktivniKoraki(r, p);
  const std = useMemo(() => standardIzvedbe(r, narocilo, strosek?.oprema, strosek?.nastavitve.ciscenjeMin), [r, narocilo, strosek]);
  const s = useMemo(
    () =>
      strosek &&
      izracunajStrosek({
        recept: r,
        preracun: p,
        cene: new Map(strosek.cene),
        nastavitve: strosek.nastavitve,
        imenaSurovin: new Map(strosek.imena),
        delovniMin: std.osebaMin,
        brezCasa: std.brezCasa,
      }),
    [r, p, strosek, std],
  );
  const evro = (n: number) =>
    new Intl.NumberFormat(B.locale, { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  const stdSkupaj = r.stdCasPripravaMin + r.stdCasDeloMin + r.stdCasPospravljanjeMin;

  // Telefon in tablica: vedno viden na dnu zaslona; računalnik: ob naslovu.
  const gumbZacni = r.aktiven && (
    <div className="flex flex-1 flex-col gap-2 lg:max-w-md lg:flex-none">
      {napakaZacetka && <p role="alert" className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napakaZacetka}</p>}
      <button
        type="button"
        disabled={poteka || p.skupajG <= 0}
        onClick={() =>
          zacni(async () => {
            const x = await zacniPripravo(r.id, narocilo);
            if (x && !x.ok) setNapakaZacetka(x.napaka);
          })
        }
        className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-green-800 px-8 text-2xl font-bold text-white active:bg-green-900 disabled:opacity-40 lg:min-h-14"
      >
        <Play size={26} fill="currentColor" /> {B.izvedba.zacniIzvedbo}
      </button>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <header>
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <h1 className="text-2xl leading-tight font-bold break-words">
              {r.stevilka !== null && <span className="font-normal text-gray-600">{r.stevilka}. </span>}
              {r.ime}
            </h1>
            <GumbUredi naslov={naslovi.osnovno} onClick={uredi("osnovno")} />
          </div>
          <div className="flex shrink-0 items-start gap-3">
            {urejanje && (
              <button
                type="button"
                disabled={poteka}
                aria-pressed={r.aktiven}
                onClick={() =>
                  zacni(async () => {
                    const x = await aktivnostReceptaAkcija(r.id, !r.aktiven);
                    setNapakaAktivnosti(x.ok ? null : x.napake.join(" "));
                    if (x.ok) router.refresh();
                  })
                }
                className={`min-h-11 rounded-xl px-4 text-lg font-bold disabled:opacity-40 ${r.aktiven ? "bg-green-100 text-green-950" : "bg-gray-200 text-gray-800"}`}
              >
                {r.aktiven ? B.recepti.aktivenGumb : B.recepti.neaktivenGumb}
              </button>
            )}
            <div className="max-lg:hidden">{gumbZacni}</div>
          </div>
        </div>
        {napakaAktivnosti && <p role="alert" className="mt-2 rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napakaAktivnosti}</p>}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-lg text-gray-700">
          {r.alergeni.length > 0 && (
            <span>
              <b>{B.recepti.alergeni}:</b> {r.alergeni.join(", ")}
            </span>
          )}
          {r.rokUporabeDni !== null && <span>{B.recepti.rok(r.rokUporabeDni)}</span>}
          {r.skupina && (
            <span>
              <b>{B.urejevalnik.skupina}:</b> {r.skupina}
            </span>
          )}
          {r.shranjevanje && (
            <span>
              <b>{B.recepti.shranjevanje}:</b> {r.shranjevanje}
            </span>
          )}
          {stdSkupaj > 0 && (
            <span className="flex items-center gap-1">
              <Clock size={20} /> {B.recepti.stdCas}: {B.recepti.min(stdSkupaj)} (
              {(["priprava", "delo", "pospravljanje"] as const)
                .map((f) =>
                  `${B.recepti.faze[f].toLowerCase()} ${
                    { priprava: r.stdCasPripravaMin, delo: r.stdCasDeloMin, pospravljanje: r.stdCasPospravljanjeMin }[f]
                  }`,
                )
                .join(", ")}
              )
            </span>
          )}
        </div>
      </header>

      <IzbiraKolicine recept={r} narocilo={narocilo} onChange={(n) => { setNarocilo(n); setKolicinaShranjena(false); }} preracun={p} />
      {urejanje && (
        <div className="-mt-4 flex flex-wrap items-center gap-2">
          <button type="button" disabled={poteka || p.skupajG <= 0} onClick={() => shraniKolicino(narocilo)} className="min-h-11 rounded-xl bg-gray-200 px-4 text-lg font-bold disabled:opacity-40">
            {B.recepti.nastaviPrivzeto}
          </button>
          {imaPrivzeto && (
            <button type="button" disabled={poteka} onClick={() => shraniKolicino(null)} className="min-h-11 rounded-xl px-3 text-lg font-semibold text-gray-700 underline disabled:opacity-40">
              {B.recepti.odstraniPrivzeto}
            </button>
          )}
          {kolicinaShranjena && <span role="status" className="text-lg font-semibold text-green-900">{B.recepti.privzetoShranjeno}</span>}
        </div>
      )}

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-16"><div className="flex flex-col gap-6">
      <Razdelek naslov={naslovi.sestavine} naUredi={uredi("sestavine")}>
        <ul className="divide-y divide-gray-200">
          {p.sestavine.map((s, i) => (
            <li key={s.kljuc} className="flex flex-col py-0.5 text-xl lg:text-lg">
              {s.skupina && s.skupina !== p.sestavine[i - 1]?.skupina && (
                <span className="text-base font-bold text-gray-600">{s.skupina}</span>
              )}
              <Vrstica onClick={urediVrstico("sestavine", i, s.ime)}>
                <span className="flex min-h-11 items-center justify-between gap-4">
                  <span className="min-w-0 break-words">{s.ime}</span>
                  <b className="shrink-0 text-2xl leading-none whitespace-nowrap tabular-nums">
                    {(r.sestavine[i]?.kolicinaG ?? 0) > 0 ? fmt(s.g) : <span className="mr-1 rounded bg-amber-100 px-2 py-0.5 text-base font-semibold text-amber-900">{B.splosno.nepopolno}</span>}
                    <span className="inline-block w-6 text-right text-lg font-normal">{s.enota === "kos" ? B.splosno.kos : "g"}</span>
                  </b>
                </span>
              </Vrstica>
            </li>
          ))}
        </ul>
      </Razdelek>

      {(urejanje || r.embalaza.length > 0) && (
        <Razdelek naslov={naslovi.embalaza} naUredi={uredi("embalaza")}>
          {r.embalaza.length === 0 ? <p className="text-xl">–</p> : <ul className="divide-y divide-gray-200">
            {p.embalaza.map((e) => (
              <li key={e.kljuc} className="flex justify-between gap-4 py-2 text-lg">
                <span>
                  {e.ime}<span className="text-gray-600">, {e.kupec}</span>
                </span>
                <b className="tabular-nums">{fmt(e.kosi)} kos</b>
              </li>
            ))}
          </ul>}
          {p.neporabljenoG > 0 && (
            <p className="mt-2 text-gray-600">{B.recepti.neporabljeno(fmt(p.neporabljenoG))}</p>
          )}
        </Razdelek>
      )}

      {zaloga && <Razdelek naslov={B.cilji.naslov}>{zaloga}</Razdelek>}

      {s && (
        <Razdelek naslov={B.strosek.naslov}>
          {s.nepopoln && (
            <p className="mb-3 rounded-lg bg-amber-100 p-3 text-lg font-semibold text-amber-900">
              {B.strosek.nepopoln}: {s.manjka.join(", ")}
            </p>
          )}
          <ul className="divide-y divide-gray-200 text-lg">
            {(
              [
                [B.strosek.surovine, s.surovine],
                [B.strosek.embalaza, s.embalaza],
                [B.strosek.delo, s.delo],
                [B.strosek.rezija, s.rezija],
              ] as const
            ).map(([ime, znesek]) => (
              <li key={ime} className="flex justify-between gap-4 py-2">
                <span>{ime}</span>
                <b className="tabular-nums">{evro(znesek)}</b>
              </li>
            ))}
            <li className="flex justify-between gap-4 py-2 text-xl">
              <span className="font-bold">{B.strosek.skupaj}</span>
              <b className="tabular-nums">{evro(s.skupaj)}</b>
            </li>
            {s.naKg !== null && (
              <li className="flex justify-between gap-4 py-2">
                <span>{B.strosek.naKg}</span>
                <b className="tabular-nums">{evro(s.naKg)}</b>
              </li>
            )}
          </ul>
          {s.naEnoto.length > 0 && (
            <>
              <h3 className="mt-3 text-xl font-bold">{B.strosek.naEnoto}</h3>
              <ul className="divide-y divide-gray-200 text-lg">
                {s.naEnoto.map((e) => (
                  <li key={e.kljuc} className="flex justify-between gap-4 py-2">
                    <span>
                      {e.ime}<span className="text-gray-600">, {e.kupec}</span>
                    </span>
                    <b className="tabular-nums">{evro(e.naKos)}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-2 text-gray-600">{B.strosek.pojasnilo(B.recepti.min(Math.round(std.osebaMin * 10) / 10))}
            {std.ocena.length > 0 && ` ${B.standard.ocena(std.manjka)}.`}</p>
        </Razdelek>
      )}

      {(urejanje || brezDvojnikov(r.pripomocki).length > 0) && (
        <Razdelek naslov={naslovi.pripomocki} naUredi={uredi("pripomocki")}>
          <p className="text-lg">{brezDvojnikov(r.pripomocki).join(", ") || "–"}</p>
        </Razdelek>
      )}

      {(urejanje || r.kktPredZacetkom.length > 0) && (
        <Razdelek naslov={naslovi.kktPred} naUredi={uredi("kktPred")}>
          {r.kktPredZacetkom.length === 0 && <p className="text-xl">–</p>}
          <ul className="flex flex-col gap-1 text-lg">
            {r.kktPredZacetkom.map((k) => (
              <li key={k} className="flex items-start gap-2">
                <CheckCircle2 size={24} className="mt-1 shrink-0 text-green-800" /> {k}
              </li>
            ))}
          </ul>
        </Razdelek>
      )}

      </div>
      <Razdelek naslov={naslovi.koraki} naUredi={uredi("koraki")}>
        <ol className="flex flex-col gap-4">
          {koraki.map((k, i) => (
            <li key={k.id ?? i} className={`flex gap-3 ${k.velja ? "" : "opacity-40"}`}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-lg font-bold">
                {i + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Vrstica onClick={urediVrstico("koraki", i, `${B.urejevalnik.korakSestavine} ${i + 1}`)}>
                  <span className="block text-base font-semibold text-gray-600">
                    {B.recepti.faze[k.faza]}
                    {k.timerMin ? `, ${B.recepti.timer(k.timerMin)}` : ""}
                  </span>
                  <span className="block text-lg">
                    {besediloKoraka(k.besedilo, r, p).map((d, j) =>
                      d.tip === "vrednost" ? <b key={j}>{d.vsebina}</b> : <span key={j}>{d.vsebina}</span>,
                    )}
                  </span>
                </Vrstica>
                {!k.velja && <p className="italic">{B.recepti.preskocen}</p>}
                {k.cakanjeDlje && i < koraki.length - 1 && (
                  <p className="flex items-center gap-2 text-lg font-semibold text-gray-700">
                    <Moon size={22} className="shrink-0" aria-hidden /> {B.korak.naslednjiDan}
                  </p>
                )}
                {k.kkt.length > 0 && (
                  <ul className="flex flex-col gap-1">
                    {k.kkt.map((x, j) => (
                      <li key={x} className="flex items-start gap-2 text-lg">
                        <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-green-800" /> {B.recepti.kkt}: {x}
                        {k.kktMeje?.[j] ? ` (${opisMeje(k.kktMeje[j])})` : ""}
                      </li>
                    ))}
                  </ul>
                )}
                {k.videoUrl && (
                  <a href={k.videoUrl} target="_blank" rel="noreferrer" className="flex min-h-10 items-center gap-2 text-lg text-green-900 underline">
                    <PlayCircle size={24} /> {B.recepti.video}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Razdelek>
      </div>

      {children}

      {gumbZacni && <SpodnjaVrstica razred="lg:hidden">{gumbZacni}</SpodnjaVrstica>}

      {urejanje && okno && (
        <dialog
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          aria-label={B.urejevalnik.urediSklop(okno.naslov)}
          onClose={() => setOkno(null)}
          className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-t-3xl bg-white px-4 pt-4 backdrop:bg-black/50 md:mb-auto md:rounded-3xl"
        >
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-xl font-bold">{okno.naslov}</h2>
            <button type="button" onClick={() => setOkno(null)} aria-label={B.izvedba.zapri} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl active:bg-gray-100">
              <X size={26} aria-hidden />
            </button>
          </div>
          <Urejevalnik {...urejanje} sklop={okno.sklop} vrstica={okno.vrstica} zapri={() => setOkno(null)} />
        </dialog>
      )}
    </div>
  );
}

/** Vrstica, ki jo admin s pritiskom odpre za urejanje; za druge navadno besedilo. */
function Vrstica({ onClick, children }: { onClick?: () => void; children: React.ReactNode }) {
  if (!onClick) return <div>{children}</div>;
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center gap-3 rounded-xl text-left active:bg-gray-100">
      <span className="min-w-0 flex-1">{children}</span>
      <Pencil size={18} className="shrink-0 text-gray-500" aria-hidden />
    </button>
  );
}

function GumbUredi({ naslov, onClick }: { naslov: string; onClick?: () => void }) {
  const B = useB();
  if (!onClick) return null;
  return (
    <button type="button" onClick={onClick} aria-label={B.urejevalnik.urediSklop(naslov)} className="flex size-11 shrink-0 items-center justify-center rounded-xl text-green-800 active:bg-gray-100">
      <Pencil size={22} aria-hidden />
    </button>
  );
}

function Razdelek({ naslov, naUredi, children }: { naslov: string; naUredi?: () => void; children: React.ReactNode }) {
  return (
    <section className="border-t border-gray-300 pt-3">
      <div className="mb-1 flex min-h-11 items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{naslov}</h2>
        <GumbUredi naslov={naslov} onClick={naUredi} />
      </div>
      {children}
    </section>
  );
}
