"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import type { IzdelekSCiljem } from "@/lib/zaloga-streznik";
import { PoljeSkatle } from "@/components/polje-skatle";
import { danVTednu, imeDneva } from "@/lib/datum";
import { razdeli, sestavi, vOklepaju } from "@/lib/pakiranje";
import { odstraniReceptAkcija, predlogAkcija, shraniCiljAkcija } from "./akcije";

export function KarticaCilja({ izdelek: i }: { izdelek: IzdelekSCiljem }) {
  const B = useB();
  const router = useRouter();
  const najvec0 = i.cilj?.cilj ?? 0;
  const delitev = i.vSkatli && najvec0 ? razdeli(najvec0, i.vSkatli) : null;
  const [vpisano, setVpisano] = useState({
    // pri škatlah je `najvec` »posamezno«, škatle so posebej
    najvec: String((delitev ? delitev.ostanek : najvec0) || ""),
    poraba: String(i.cilj?.poraba ?? "").replace(".", ","),
  });
  const [skatle, setSkatle] = useState(delitev ? String(delitev.skatel || "") : "");
  // meja za izpust izdelave po potrebi (shranjena kot `minimum`)
  const meja0 = i.cilj?.minimum ?? 0;
  const mejaDelitev = i.vSkatli && meja0 ? razdeli(meja0, i.vSkatli) : null;
  const [meja, setMeja] = useState(String((mejaDelitev ? mejaDelitev.ostanek : meja0) || ""));
  const [mejaSkatle, setMejaSkatle] = useState(mejaDelitev ? String(mejaDelitev.skatel || "") : "");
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
    <li className="flex flex-col gap-2 rounded-xl border border-gray-300 p-3 text-lg">
      <b className="text-xl">
        {i.recept} · {i.embalaza}
      </b>
      <span className="flex flex-wrap gap-x-3">
        <span>{B.zaloga.naZalogi(i.stanje)}{vOklepaju(i.stanje, i.vSkatli, B.skatle)}</span>
        {i.povprecje !== null && <span>{B.cilji.povprecje(i.povprecje)}</span>}
        {i.nujno && <b className="text-red-700">{B.cilji.nujno}</b>}
        {i.manjka > 0 && <b>{B.cilji.manjka(i.manjka)}{vOklepaju(i.manjka, i.vSkatli, B.skatle)}</b>}
      </span>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const cilj = i.vSkatli ? sestavi(skatle, vpisano.najvec, i.vSkatli) : vpisano.najvec;
          // minimum = meja za izpust; pri izdelkih brez naloge »po potrebi« z zaslona izgine in shranjena vrednost ostane
          const minimum = i.poPotrebi ? (i.vSkatli ? sestavi(mejaSkatle, meja, i.vSkatli) : meja) : String(meja0);
          poslji(() => shraniCiljAkcija(i.kljuc, { cilj, minimum, poraba: vpisano.poraba }));
        }}
      >
        <label className="flex min-w-24 flex-1 flex-col">
          <span className="text-base text-gray-700">{B.cilji.polja.poraba}</span>
          <input
            inputMode="decimal"
            value={vpisano.poraba}
            onChange={(e) => setVpisano({ ...vpisano, poraba: e.target.value })}
            className="h-12 w-full rounded-xl border-2 border-gray-300 text-center text-2xl font-bold"
          />
        </label>
        {i.vSkatli ? (
          <div className="flex min-w-48 flex-[2] flex-col">
            <span className="text-base text-gray-700">{B.cilji.polja.najvec}</span>
            <PoljeSkatle
              vSkatli={i.vSkatli}
              stanje={najvec0}
              skatle={skatle}
              ostanek={vpisano.najvec}
              onChange={(s, o) => {
                setSkatle(s);
                setVpisano({ ...vpisano, najvec: o });
              }}
            />
          </div>
        ) : (
          <label className="flex min-w-24 flex-1 flex-col">
            <span className="text-base text-gray-700">{B.cilji.polja.najvec}</span>
            <input
              inputMode="numeric"
              value={vpisano.najvec}
              onChange={(e) => setVpisano({ ...vpisano, najvec: e.target.value })}
              className="h-12 w-full rounded-xl border-2 border-gray-300 text-center text-2xl font-bold"
            />
          </label>
        )}
        {i.poPotrebi &&
          (i.vSkatli ? (
            <div className="flex min-w-48 basis-full flex-col">
              <span className="text-base text-gray-700">{B.cilji.polja.izpusti}</span>
              <PoljeSkatle
                vSkatli={i.vSkatli}
                stanje={meja0}
                skatle={mejaSkatle}
                ostanek={meja}
                onChange={(s, o) => {
                  setMejaSkatle(s);
                  setMeja(o);
                }}
              />
            </div>
          ) : (
            <label className="flex min-w-24 basis-full flex-col">
              <span className="text-base text-gray-700">{B.cilji.polja.izpusti}</span>
              <input
                inputMode="numeric"
                value={meja}
                onChange={(e) => setMeja(e.target.value)}
                className="h-12 w-full max-w-40 rounded-xl border-2 border-gray-300 text-center text-2xl font-bold"
              />
            </label>
          ))}
        <button disabled={poteka} className="h-12 rounded-xl bg-green-800 px-4 font-bold text-white disabled:opacity-40">
          {B.cilji.shrani}
        </button>
      </form>
      {i.izracunanCilj !== null && (
        <p className="flex flex-wrap gap-x-3 text-gray-800">
          <b>{B.cilji.cilj(i.izracunanCilj)}{vOklepaju(i.izracunanCilj, i.vSkatli, B.skatle)}</b>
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
              className="min-h-11 flex-1 rounded-xl bg-green-800 font-bold text-white disabled:opacity-40"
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
      {potrdiOdstranitev ? (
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
      ) : (
        <button
          type="button"
          onClick={() => setPotrdiOdstranitev(true)}
          className="min-h-11 self-start rounded-xl border border-gray-300 px-4 font-semibold text-gray-700"
        >
          {B.cilji.odstrani}
        </button>
      )}
      {napaka && <p className="rounded-lg bg-red-100 p-2 font-semibold text-red-900">{napaka}</p>}
    </li>
  );
}
