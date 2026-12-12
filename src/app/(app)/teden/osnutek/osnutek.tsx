"use client";

import { useState, useTransition } from "react";
import { useB } from "@/components/jezik";
import { imeDneva } from "@/lib/datum";
import type { RazlogOsnutka } from "@/lib/podatki/tipi";
import type { PogledOsnutka } from "@/lib/osnutek-streznik";
import { potrdiAkcija, sestaviAkcija, urediAkcija, type RezultatOsnutka } from "./akcije";

const izbira = "h-10 min-w-0 rounded-xl border border-gray-300 bg-white px-2 text-base";
const glavni = "min-h-10 rounded-xl bg-green-800 px-5 text-lg font-bold text-white disabled:opacity-40";
const ure = (min: number) => `${(Math.round(min / 6) / 10).toLocaleString("sl-SI")} h`;

export function Osnutek({ podatki: d }: { podatki: PogledOsnutka }) {
  const B = useB();
  const t = B.osnutek;
  const [napaka, setNapaka] = useState<string | null>(null);
  const [recept, setRecept] = useState("");
  const [dan, setDan] = useState(d.izbiraDni[0] ?? "");
  const [poteka, zacni] = useTransition();
  const odprt = d.stanje === "odprt";
  const poslji = (f: () => Promise<RezultatOsnutka>) =>
    zacni(async () => {
      const r = await f();
      setNapaka(r.ok ? null : r.napaka);
    });
  const imeDne = (x: string) => imeDneva(x, true, B.locale);
  const razlog = (r: RazlogOsnutka) =>
    r.vrsta === "obhod"
      ? t.razlogObhod(r.zaloga.map((z) => t.zaloga(z.embalaza, z.stanje, z.cilj)).join("; "), r.zaporedna, r.sarz)
      : r.vrsta === "cikel"
        ? t.razlogCikel(imeDne(r.zmanjka))
        : t.razlogRocno;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-gray-700">{t.namig}</p>
      <p className="text-gray-700">{d.obhod ? t.obhod(new Date(d.obhod).toLocaleDateString(B.locale, { timeZone: "Europe/Ljubljana" })) : t.brezObhoda}</p>
      {d.stanje === "ni" && <p className="text-lg font-semibold">{t.ni}</p>}
      {d.stanje === "potrjen" && <p className="rounded-xl bg-green-100 p-3 text-lg font-semibold text-green-900">{t.potrjen}</p>}
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={poteka || !d.izbiraDni.length} onClick={() => poslji(() => sestaviAkcija(d.teden))} className={odprt ? "min-h-10 rounded-xl bg-gray-200 px-4 text-lg font-bold disabled:opacity-40" : glavni}>
          {odprt ? t.znova : t.sestavi}
        </button>
        {odprt && (
          <button type="button" disabled={poteka} onClick={() => poslji(() => potrdiAkcija(d.teden))} className={glavni}>
            {t.potrdi}
          </button>
        )}
      </div>

      <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
        {d.dnevi.map((x) => (
          <div key={x.datum} className="flex flex-col gap-2 rounded-xl border border-gray-300 p-3">
            <h2 className="text-xl font-bold">{imeDne(x.datum)}</h2>
            {x.obstojece.map((n) => (
              <p key={n.id} className="rounded-lg bg-gray-100 p-2 text-gray-700">
                {n.ime}
                <span className="block text-sm">{[n.oseba, n.min > 0 ? ure(n.min) : null].filter(Boolean).join(" · ")}</span>
              </p>
            ))}
            {x.nove.map((n) => (
              <div key={n.kljuc} className="flex flex-col gap-2 rounded-lg border-2 border-green-700 p-2">
                <p className="text-lg font-bold">
                  {n.ime} <span className="text-sm font-normal">{ure(n.min)}</span>
                  {n.nujno && <span className="ml-2 rounded bg-red-100 px-1 text-sm text-red-900">{t.nujno}</span>}
                </p>
                <p className="text-sm text-gray-700">{razlog(n.razlog)}</p>
                {n.zeVPlanu && <p className="text-sm font-semibold text-amber-700">{t.zeVPlanu}</p>}
                <div className="flex flex-wrap gap-2">
                  <select aria-label={t.dan} disabled={poteka} value={x.datum} onChange={(e) => poslji(() => urediAkcija(d.teden, { vrsta: "premakni", kljuc: n.kljuc, datum: e.target.value }))} className={izbira}>
                    {[...new Set([x.datum, ...d.izbiraDni])].map((v) => (
                      <option key={v} value={v}>{imeDne(v)}</option>
                    ))}
                  </select>
                  <select aria-label={t.oseba} disabled={poteka} value={n.osebaId ?? ""} onChange={(e) => poslji(() => urediAkcija(d.teden, { vrsta: "oseba", kljuc: n.kljuc, osebaId: e.target.value || null }))} className={izbira}>
                    <option value="">{t.naVlogi}</option>
                    {n.osebe.map((o) => (
                      <option key={o.id} value={o.id}>{o.ime}</option>
                    ))}
                  </select>
                  <button type="button" disabled={poteka} onClick={() => poslji(() => urediAkcija(d.teden, { vrsta: "odstrani", kljuc: n.kljuc }))} className="min-h-10 text-base text-red-800 underline">
                    {t.odstrani}
                  </button>
                </div>
              </div>
            ))}
            {(x.ure.length > 0 || x.stroji.length > 0) && (
              <div className="border-t border-gray-200 pt-2 text-sm">
                {x.ure.map((o) => (
                  <p key={o.ime ?? ""} className={o.ime && o.min > d.maxMin ? "font-bold text-red-700" : ""}>
                    {o.ime ?? t.brezOsebe}: {ure(o.min)}
                    {o.ime && ` / ${ure(d.maxMin)}`}
                  </p>
                ))}
                {x.stroji.length > 0 && <p className="mt-1 font-semibold">{t.stroji}</p>}
                {x.stroji.map((s) => (
                  <p key={s.opremaId} className={s.minute > s.naVoljoMin ? "font-bold text-red-700" : ""}>
                    {s.ime}: {ure(s.minute)} / {ure(s.naVoljoMin)}
                    {s.nadomestek && ` → ${s.nadomestek}`}
                  </p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {odprt && d.izbiraDni.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 font-semibold">
            {t.recept}
            <select value={recept} onChange={(e) => setRecept(e.target.value)} className={izbira}>
              <option value="">–</option>
              {d.recepti.map((r) => (
                <option key={r.id} value={r.id}>{r.ime}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            {t.dan}
            <select value={dan} onChange={(e) => setDan(e.target.value)} className={izbira}>
              {d.izbiraDni.map((v) => (
                <option key={v} value={v}>{imeDne(v)}</option>
              ))}
            </select>
          </label>
          <button type="button" disabled={poteka || !recept} onClick={() => poslji(() => urediAkcija(d.teden, { vrsta: "dodaj", receptId: recept, datum: dan }))} className={glavni}>
            {t.dodaj}
          </button>
        </div>
      )}
    </div>
  );
}
