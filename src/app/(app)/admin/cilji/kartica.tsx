"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import type { IzdelekSCiljem } from "@/lib/zaloga-streznik";
import { vOklepaju } from "@/lib/pakiranje";
import { odstraniReceptAkcija, predlogAkcija, shraniCiljAkcija } from "./akcije";

export function KarticaCilja({ izdelek: i }: { izdelek: IzdelekSCiljem }) {
  const B = useB();
  const router = useRouter();
  const [vpisano, setVpisano] = useState({
    cilj: String(i.cilj?.cilj || ""),
    minimum: String(i.cilj?.minimum || ""),
    poraba: String(i.cilj?.poraba ?? "").replace(".", ","),
  });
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
          poslji(() => shraniCiljAkcija(i.kljuc, vpisano));
        }}
      >
        {(["cilj", "minimum", "poraba"] as const).map((polje) => (
          <label key={polje} className="flex min-w-24 flex-1 flex-col">
            <span className="text-base text-gray-700">{B.cilji.polja[polje]}</span>
            <input
              inputMode={polje === "poraba" ? "decimal" : "numeric"}
              value={vpisano[polje]}
              onChange={(e) => setVpisano({ ...vpisano, [polje]: e.target.value })}
              className="h-12 w-full rounded-xl border-2 border-gray-300 text-center text-2xl font-bold"
            />
          </label>
        ))}
        <button disabled={poteka} className="h-12 rounded-xl bg-green-800 px-4 font-bold text-white disabled:opacity-40">
          {B.cilji.shrani}
        </button>
      </form>
      {i.cilj && i.najvec !== null && i.cilj.cilj > i.najvec && (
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
