"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useB } from "@/components/jezik";
import type { IzdelekZaloge } from "@/lib/zaloga-streznik";
import { shraniObhodAkcija } from "../akcije";

export function ObrazecObhoda({ nalogaId, skupine }: { nalogaId: string; skupine: { ime: string; izdelki: IzdelekZaloge[] }[] }) {
  const B = useB();
  const router = useRouter();
  const [vpisano, setVpisano] = useState<Record<string, string>>({});
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  return (
    // Enter (»naprej« na telefonu) skoči v naslednje polje namesto shranjevanja.
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
        e.preventDefault();
        const polja = [...e.currentTarget.querySelectorAll("input")];
        polja[polja.indexOf(e.target) + 1]?.focus();
      }}
    >
      <p className="text-lg text-gray-700">{B.zaloga.pojasnilo}</p>
      {skupine.map((s) => (
        <fieldset key={s.ime} className="flex flex-col gap-2">
          <legend className="mb-2 text-2xl font-bold">{s.ime}</legend>
          {s.izdelki.map((i) => (
            <label key={i.kljuc} className="flex items-center justify-between gap-3 rounded-xl border border-gray-300 p-3">
              <span className="flex flex-col">
                <b className="text-lg">{i.recept}</b>
                <span className="text-gray-700">{i.embalaza} · {B.zaloga.izracun(i.stanje)}</span>
              </span>
              <input
                inputMode="numeric"
                enterKeyHint="next"
                value={vpisano[i.kljuc] ?? ""}
                placeholder={String(i.stanje)}
                onChange={(e) => setVpisano({ ...vpisano, [i.kljuc]: e.target.value })}
                className="h-14 w-24 shrink-0 rounded-xl border-2 border-gray-300 text-center text-2xl font-bold"
              />
            </label>
          ))}
        </fieldset>
      ))}
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      <button
        type="button"
        disabled={poteka}
        onClick={() =>
          zacni(async () => {
            const r = await shraniObhodAkcija(nalogaId, vpisano);
            setNapaka(r.ok ? null : r.napaka);
            router.refresh();
          })
        }
        className="min-h-11 rounded-2xl bg-green-800 text-2xl font-bold text-white disabled:opacity-40"
      >
        {B.zaloga.shrani}
      </button>
    </form>
  );
}
