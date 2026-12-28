"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useB } from "@/components/jezik";
import type { IzdelekSCiljem } from "@/lib/zaloga-streznik";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { isci } from "@/lib/iskanje";
import { danVTednu, imeDneva } from "@/lib/datum";
import { odstraniReceptAkcija, predlogAkcija, shraniCiljAkcija } from "./akcije";

/** Iskanje po seznamu. Nezadetki se samo skrijejo, da se vpisane, še neshranjene vrednosti ne izgubijo. */
export function SeznamCiljev({ izdelki }: { izdelki: IzdelekSCiljem[] }) {
  const B = useB();
  const [iskanje, setIskanje] = useState("");
  const zadetki = isci(izdelki, iskanje, (i) => `${i.recept} ${i.embalaza}`);
  const skriti = izdelki.filter((i) => !zadetki.includes(i));
  return (
    <>
      <IskalnoPolje vrednost={iskanje} naSpremembo={setIskanje} besedilo={B.recepti.isci} />
      {zadetki.length === 0 && <p className="text-lg text-gray-500">{B.recepti.niZadetkov}</p>}
      <ul className="grid gap-x-8 gap-y-6 lg:grid-cols-2 2xl:grid-cols-3">
        {[...zadetki, ...skriti].map((i) => (
          // ključ z vrednostmi: po potrjenem predlogu polja pokažejo nove številke
          <KarticaCilja key={`${i.kljuc}|${JSON.stringify(i.cilj)}`} izdelek={i} skrita={skriti.includes(i)} />
        ))}
      </ul>
    </>
  );
}

/** `naReceptu`: ime recepta in gumb za odstranitev sta že na strani recepta. */
export function KarticaCilja({ izdelek: i, skrita, naReceptu }: { izdelek: IzdelekSCiljem; skrita?: boolean; naReceptu?: boolean }) {
  const B = useB();
  const router = useRouter();
  // vse na tej kartici je v kosih; škatle in vrečke so samo pri štetju in vpisu izplena
  const najvec0 = i.cilj?.cilj ?? 0;
  const [najvec, setNajvec] = useState(String(najvec0 || ""));
  const [poraba, setPoraba] = useState(String(i.cilj?.poraba ?? "").replace(".", ","));
  // meja za izpust izdelave po potrebi (shranjena kot `minimum`)
  const meja0 = i.cilj?.minimum ?? 0;
  const [meja, setMeja] = useState(String(meja0 || ""));
  const imeD = (d: number) => B.cilji.dnevi[d - 1];
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  const [potrdiOdstranitev, setPotrdiOdstranitev] = useState(false);

  const poslji = (dejanje: () => ReturnType<typeof shraniCiljAkcija>) =>
    zacni(async () => {
      const r = await dejanje();
      setNapaka(r.ok ? null : r.napaka);
      if (r.ok) router.refresh();
    });

  return (
    <li hidden={skrita} className={`flex flex-col gap-2 border-t border-gray-300 pt-4 text-lg ${naReceptu ? "first:border-t-0 first:pt-0" : ""}`}>
      <div className="flex items-start gap-2">
        <b className="min-w-0 flex-1 text-xl">
          {naReceptu ? i.embalaza : `${i.recept}, ${i.embalaza}`}
        </b>
        {!naReceptu && <button
          type="button"
          onClick={() => setPotrdiOdstranitev(true)}
          aria-label={B.cilji.odstrani}
          title={B.cilji.odstrani}
          className="-mt-2 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-gray-600 active:bg-gray-100"
        >
          <Trash2 size={22} aria-hidden />
        </button>}
      </div>
      {potrdiOdstranitev && (
        <div className="flex flex-col gap-2 rounded-lg bg-gray-100 p-2">
          <p className="font-semibold">{B.cilji.odstraniVprasanje(i.recept)}</p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={poteka}
              onClick={() => poslji(() => odstraniReceptAkcija(i.receptId))}
              className="min-h-11 flex-1 rounded-xl bg-red-800 font-bold text-white disabled:opacity-40"
            >
              {B.cilji.odstraniDa}
            </button>
            <button
              type="button"
              onClick={() => setPotrdiOdstranitev(false)}
              className="min-h-11 flex-1 rounded-xl bg-gray-200 font-bold"
            >
              {B.cilji.preklici}
            </button>
          </div>
        </div>
      )}
      <span className="flex flex-wrap items-baseline gap-x-3">
        <span className="text-2xl font-bold">{B.zaloga.naZalogi(i.stanje)}</span>
        {i.povprecje !== null && <span>{B.cilji.povprecje(i.povprecje)}</span>}
        {i.nujno && <b className="text-red-700">{B.cilji.nujno}</b>}
        {i.manjka > 0 && <b>{B.cilji.manjka(i.manjka)}</b>}
      </span>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          // minimum = meja za izpust; pri izdelkih brez naloge »po potrebi« z zaslona izgine in shranjena vrednost ostane
          const minimum = i.poPotrebi ? meja.trim() : String(meja0);
          poslji(() => shraniCiljAkcija(i.kljuc, { cilj: najvec.trim(), minimum, poraba }));
        }}
      >
        <label className="flex min-w-24 flex-1 flex-col">
          <span className="text-base text-gray-700">{B.cilji.polja.poraba}</span>
          <input
            inputMode="decimal"
            value={poraba}
            onChange={(e) => setPoraba(e.target.value)}
            className="h-12 w-full rounded-xl border border-gray-300 text-center text-xl font-bold lg:h-11"
          />
        </label>
        <label className="flex min-w-24 flex-1 flex-col">
            <span className="text-base text-gray-700">{B.cilji.polja.najvec}</span>
            <input
              inputMode="numeric"
              value={najvec}
              onChange={(e) => setNajvec(e.target.value)}
              className="h-12 w-full rounded-xl border border-gray-300 text-center text-xl font-bold lg:h-11"
            />
          </label>
        {i.poPotrebi && (
          <label className="flex min-w-24 basis-full flex-col">
            <span className="text-base text-gray-700">{B.cilji.polja.izpusti}</span>
            <input
              inputMode="numeric"
              value={meja}
              onChange={(e) => setMeja(e.target.value)}
              className="h-12 w-full max-w-40 rounded-xl border border-gray-300 text-center text-xl font-bold lg:h-11"
            />
          </label>
        )}
        <button disabled={poteka} className="h-12 basis-full rounded-xl bg-gray-200 px-4 font-bold disabled:opacity-40 lg:h-11">
          {B.cilji.shrani}
        </button>
      </form>
      {i.izracunanCilj !== null && (
        <p className="flex flex-wrap gap-x-3 text-gray-800">
          <b>{B.cilji.cilj(i.izracunanCilj)}</b>
          <span>{i.zdrziDo ? B.cilji.zdrziDo(imeDneva(i.zdrziDo, true, B.locale)) : B.cilji.zdrziVse}</span>
          {i.izdelave.length > 0 && (
            <span>
              {B.cilji.izdelava(
                i.izdelave.map((o) => (o.od === o.do_ ? imeD(danVTednu(o.od)) : `${imeD(danVTednu(o.od))}–${imeD(danVTednu(o.do_))}`)).join(", "),
              )}
            </span>
          )}
        </p>
      )}
      {i.stalniDnevi.length > 0 && <p className="text-gray-800">{B.cilji.stalno(i.stalniDnevi.map(imeD).join(", "))}</p>}
      {i.izracunanCilj === null && i.cilj && i.najvec !== null && i.cilj.cilj > i.najvec && (
        <p className="rounded-lg bg-amber-100 p-2 font-semibold text-amber-900">{B.cilji.prevec(i.rokDni!, i.najvec)}</p>
      )}
      {i.predlog && (
        <div className="flex flex-col gap-2 rounded-lg bg-green-50 p-2 text-green-950">
          <p className="font-semibold">{B.cilji.predlog(i.predlog.poraba, i.predlog.cilj, i.predlog.minimum)}</p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={poteka}
              onClick={() => poslji(() => predlogAkcija(i.kljuc, true))}
              className="min-h-11 flex-1 rounded-xl bg-gray-200 font-bold disabled:opacity-40"
            >
              {B.cilji.potrdi}
            </button>
            <button
              type="button"
              disabled={poteka}
              onClick={() => poslji(() => predlogAkcija(i.kljuc, false))}
              className="min-h-11 flex-1 rounded-xl bg-gray-200 font-bold disabled:opacity-40"
            >
              {B.cilji.zavrni}
            </button>
          </div>
        </div>
      )}
      {napaka && <p className="rounded-lg bg-red-100 p-2 font-semibold text-red-900">{napaka}</p>}
    </li>
  );
}
