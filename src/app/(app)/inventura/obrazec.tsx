"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import { PoljeSkatle } from "@/components/polje-skatle";
import { imaStopnje, PRAZEN_VNOS, sestavi, type Pak, type Vnos } from "@/lib/pakiranje";
import { brezRusenja } from "@/lib/omrezje";
import { shraniInventuroAkcija } from "./akcije";

export interface Vrstica {
  id: string;
  ime: string;
  opis: string;
  enota: string;
  vSkatli?: number | null; // izdelek s škatlo: vnos »škatle + vrečke + kosi«
  vVrecki?: number | null;
  stanje?: number;
}
export interface Skupina {
  ime: string;
  vrstice: Vrstica[];
}

export function ObrazecInventure({ skupine, izdelki }: { skupine: Skupina[]; izdelki: Vrstica[] }) {
  const B = useB();
  const router = useRouter();
  const [surovine, setSurovine] = useState<Record<string, string>>({});
  const [vpisaniIzdelki, setVpisaniIzdelki] = useState<Record<string, string>>({});
  const [vnosi, setVnosi] = useState<Record<string, Vnos>>({});
  const [sporocilo, setSporocilo] = useState<{ ok: boolean; besedilo: string } | null>(null);
  const [poteka, zacni] = useTransition();

  const pakOdVrstice = (v: Vrstica): Pak => ({ vSkatli: v.vSkatli, vVrecki: v.vVrecki });
  const polja = (vrstice: Vrstica[], vpisano: Record<string, string>, set: (v: Record<string, string>) => void, mode: "decimal" | "numeric") =>
    vrstice.map((v) => (
      <label key={v.id} className={`flex justify-between gap-3 rounded-xl border border-gray-300 p-3 ${imaStopnje(pakOdVrstice(v)) ? "flex-col" : "items-center"}`}>
        <span className="flex flex-col">
          <b className="text-lg">{v.ime}</b>
          <span className="text-gray-700">{v.opis}</span>
        </span>
        {imaStopnje(pakOdVrstice(v)) ? (
          <PoljeSkatle pak={pakOdVrstice(v)} stanje={v.stanje ?? 0} vnos={vnosi[v.id] ?? PRAZEN_VNOS} onChange={(n) => setVnosi({ ...vnosi, [v.id]: n })} />
        ) : (
        <span className="flex shrink-0 items-center gap-1">
          <input
            inputMode={mode}
            enterKeyHint="next"
            value={vpisano[v.id] ?? ""}
            onChange={(e) => set({ ...vpisano, [v.id]: e.target.value })}
            className="h-14 w-24 rounded-xl border border-gray-300 text-center text-2xl font-bold"
          />
          <span className="w-8 text-gray-600">{v.enota}</span>
        </span>
        )}
      </label>
    ));

  const skupnoIzdelki = () =>
    Object.fromEntries(izdelki.map((i) => [i.id, imaStopnje(pakOdVrstice(i)) ? sestavi(vnosi[i.id] ?? PRAZEN_VNOS, pakOdVrstice(i)) : (vpisaniIzdelki[i.id] ?? "")]));

  return (
    // Enter (»naprej« na telefonu) skoči v naslednje polje namesto shranjevanja.
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
        e.preventDefault();
        const vsa = [...e.currentTarget.querySelectorAll("input")];
        vsa[vsa.indexOf(e.target) + 1]?.focus();
      }}
    >
      <p className="text-lg text-gray-700">{B.zaloga.inventuraPojasnilo}</p>
      {skupine.map((s) => (
        <fieldset key={s.ime} className="flex flex-col gap-2 lg:grid lg:grid-cols-2 lg:items-start">
          <legend className="mb-2 text-xl font-bold">{s.ime}</legend>
          {polja(s.vrstice, surovine, setSurovine, "decimal")}
        </fieldset>
      ))}
      {izdelki.length > 0 && (
        <details>
          <summary className="min-h-14 cursor-pointer text-xl font-bold">{B.zaloga.izdelki}</summary>
          <div className="mt-2 flex flex-col gap-2 lg:grid lg:grid-cols-2 lg:items-start">{polja(izdelki, vpisaniIzdelki, setVpisaniIzdelki, "numeric")}</div>
        </details>
      )}
      {sporocilo && (
        <p className={`rounded-lg p-3 text-lg font-semibold ${sporocilo.ok ? "bg-green-100 text-green-900" : "bg-red-100 text-red-900"}`}>
          {sporocilo.besedilo}
        </p>
      )}
      <button
        type="button"
        disabled={poteka}
        onClick={() =>
          zacni(async () => {
            const r = await brezRusenja(() => shraniInventuroAkcija(surovine, skupnoIzdelki()));
            if (!r) return setSporocilo({ ok: false, besedilo: B.splosno.brezPovezave });
            if (!r.ok) return setSporocilo({ ok: false, besedilo: r.napaka });
            setSurovine({});
            setVpisaniIzdelki({});
            setVnosi({});
            setSporocilo({ ok: true, besedilo: B.zaloga.inventuraShranjena });
            router.refresh();
          })
        }
        className="min-h-14 rounded-2xl bg-green-800 text-2xl font-bold text-white disabled:opacity-40"
      >
        {B.zaloga.inventuraShrani}
      </button>
    </form>
  );
}
