"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Plus, RotateCcw } from "lucide-react";
import { useB } from "@/components/jezik";
import type { Oprema } from "@/lib/podatki/tipi";
import { shraniOpremoAkcija } from "./akcije";

const polje = "h-10 w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 text-lg";
const gumb = "flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-lg font-bold disabled:opacity-40";

function Obrazec({ stroj, oprema }: { stroj: Oprema | null; oprema: Oprema[] }) {
  const B = useB();
  const router = useRouter();
  const zacetno = {
    ime: stroj?.ime ?? "",
    ureNaDan: String(stroj?.ureNaDan ?? 8).replace(".", ","),
    nadomestekId: stroj?.nadomestekId ?? "",
    aktivna: stroj?.aktivna ?? true,
  };
  const [v, setV] = useState(zacetno);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  const shrani = (novo: typeof v) =>
    zacni(async () => {
      const r = await shraniOpremoAkcija(novo, stroj?.id);
      if (!r.ok) return setNapaka(r.napaka);
      setNapaka(null);
      setV(stroj ? novo : zacetno);
      router.refresh();
    });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        shrani(v);
      }}
      className={`flex flex-col gap-2 rounded-xl border border-gray-300 p-3 ${v.aktivna ? "" : "opacity-60"}`}
    >
      {!stroj && <h2 className="text-xl font-bold">{B.oprema.nov}</h2>}
      <div className="grid gap-2 md:grid-cols-3">
        <label className="flex flex-col text-base text-gray-700">
          {B.oprema.ime}
          <input value={v.ime} onChange={(e) => setV({ ...v, ime: e.target.value })} className={polje} />
        </label>
        <label className="flex flex-col text-base text-gray-700">
          {B.oprema.ureNaDan}
          <input inputMode="decimal" value={v.ureNaDan} onChange={(e) => setV({ ...v, ureNaDan: e.target.value })} className={polje} />
        </label>
        <label className="flex flex-col text-base text-gray-700">
          {B.oprema.nadomestek}
          <select value={v.nadomestekId} onChange={(e) => setV({ ...v, nadomestekId: e.target.value })} className={polje}>
            <option value="">{B.oprema.brez}</option>
            {oprema.filter((o) => o.id !== stroj?.id && (o.aktivna || o.id === v.nadomestekId)).map((o) => (
              <option key={o.id} value={o.id}>{o.ime}</option>
            ))}
          </select>
        </label>
      </div>
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={poteka} className={`${gumb} bg-green-800 text-white`}>
          {stroj ? B.urnik.shrani : <><Plus size={22} /> {B.urnik.dodaj}</>}
        </button>
        {stroj && (
          <button type="button" disabled={poteka} onClick={() => shrani({ ...v, aktivna: !v.aktivna })} className={`${gumb} bg-gray-200`}>
            {v.aktivna ? <Archive size={20} /> : <RotateCcw size={20} />} {v.aktivna ? B.urnik.arhiviraj : B.urnik.obnovi}
          </button>
        )}
      </div>
    </form>
  );
}

export function SeznamOpreme({ oprema }: { oprema: Oprema[] }) {
  const B = useB();
  return (
    <div className="flex flex-col gap-3">
      {oprema.length === 0 && <p className="text-lg text-gray-600">{B.oprema.prazno}</p>}
      {oprema.map((o) => (
        <Obrazec key={o.id} stroj={o} oprema={oprema} />
      ))}
      <Obrazec stroj={null} oprema={oprema} />
    </div>
  );
}
