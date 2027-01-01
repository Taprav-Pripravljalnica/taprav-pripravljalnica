"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Copy, Printer, Share2 } from "lucide-react";
import { useB } from "@/components/jezik";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import type { PodatkiTedna, PosnetekSeznama } from "@/lib/seznam-streznik";
import { besediloSeznamaNarocila, izpisKolicine, type VrsticaNarocila } from "@/lib/seznam-surovin";
import { nastaviZalogoAkcija, potrdiTedenAkcija, shraniPrejemAkcija } from "./akcije";

const gumb = "flex min-h-14 items-center gap-2 rounded-xl px-4 text-lg font-bold disabled:opacity-40";
const datumCas = (iso: string) =>
  new Intl.DateTimeFormat("sl-SI", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Ljubljana" }).format(new Date(iso));

// Na telefonu je vsaka surovina svoj sklop vrstic; ime stolpca pride iz data-oznaka.
const celica =
  "p-2 text-right tabular-nums telefon:flex telefon:justify-between telefon:gap-2 telefon:before:font-normal telefon:before:text-gray-600 telefon:before:content-[attr(data-oznaka)]";

/** Zaloga se vnaša v kg (za g) ali kosih; prikaz v istih enotah. */
const vPolje = (kolicina: number, enota: "g" | "kos") => (kolicina ? String(enota === "g" ? kolicina / 1000 : kolicina).replace(".", ",") : "");
const zalogaVnos = (v: VrsticaNarocila) => vPolje(v.zaloga, v.enota);

export function SeznamSurovin({ podatki }: { podatki: PodatkiTedna }) {
  const B = useB();
  const router = useRouter();
  const [napaka, setNapaka] = useState<string | null>(null);
  const [kopirano, setKopirano] = useState(false);
  // količine za prejem so vnaprej naročene; popravi se samo, kar je prišlo drugače
  const [prejeto, setPrejeto] = useState<Record<string, string>>(() =>
    Object.fromEntries((podatki.prejem?.vrstice ?? []).map((v) => [v.surovinaId!, vPolje(v.naroci, v.enota)])),
  );
  // kljukica »Imamo«: samo za prikaz seznama za naročilo, nič se ne shrani; kjer zaloga že zadošča, je odkljukana
  const [imamo, setImamo] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(podatki.vrstice.map((v) => [v.kljuc, v.manjka <= 0])),
  );
  const [poteka, zacni] = useTransition();
  const naslov = `${B.seznam.naslovNarocila} (${podatki.teden})`;
  const zaNarociti = podatki.vrstice.filter((v) => !imamo[v.kljuc]);
  const besedilo = besediloSeznamaNarocila(zaNarociti, naslov, podatki.sestavineBrezKolicine);

  const shrani = (surovinaId: string, vnos: string) =>
    zacni(async () => {
      if (!vnos.trim()) return; // prazno polje ne pomeni 0
      const r = await nastaviZalogoAkcija(podatki.teden, surovinaId, vnos);
      if (!r.ok) return setNapaka(r.napaka);
      setNapaka(null);
      router.refresh();
    });

  const potrdi = () =>
    zacni(async () => {
      const r = await potrdiTedenAkcija(podatki.teden);
      if (!r.ok) return setNapaka(r.napaka);
      setNapaka(null);
      router.refresh();
    });

  async function deli() {
    if (navigator.share) {
      try {
        await navigator.share({ title: naslov, text: besedilo });
        return;
      } catch {
        return; // uporabnik je preklical
      }
    }
    await kopiraj();
  }
  async function kopiraj() {
    await navigator.clipboard.writeText(besedilo);
    setKopirano(true);
    setTimeout(() => setKopirano(false), 2500);
  }

  const stanje = {
    nepotrjen: { stil: "bg-gray-100 text-gray-900", ikona: null, besedilo: B.seznam.nepotrjen },
    potrjen: { stil: "bg-green-100 text-green-900", ikona: <CheckCircle2 size={24} />, besedilo: B.seznam.potrjen },
    spremenjen: { stil: "bg-amber-100 text-amber-900", ikona: <AlertTriangle size={24} />, besedilo: B.seznam.spremenjen },
  }[podatki.stanje];

  return (
    <div className="flex flex-col gap-4">
      <p className={`flex items-center gap-2 rounded-xl p-3 text-lg font-semibold ${stanje.stil}`}>
        {stanje.ikona}
        <span>
          {stanje.besedilo}
          {podatki.potrditve[0] && ` (${podatki.potrditve[0].potrdil ?? "?"}, ${datumCas(podatki.potrditve[0].potrjeno)})`}
        </span>
      </p>

      {podatki.brezKolicine.length > 0 && (
        <p className="rounded-lg bg-amber-100 p-3 text-lg text-amber-900">
          <b>{B.seznam.brezKolicine}:</b> {podatki.brezKolicine.join(", ")}
        </p>
      )}
      {podatki.sestavineBrezKolicine.length > 0 && (
        <p className="rounded-lg bg-amber-100 p-3 text-lg text-amber-900">
          <b>{B.seznam.sestavineBrezKolicine}:</b> {podatki.sestavineBrezKolicine.join(", ")}
        </p>
      )}
      {podatki.brezRecepta.length > 0 && (
        <p className="rounded-lg bg-gray-100 p-3 text-gray-800">
          {B.seznam.brezRecepta}: {podatki.brezRecepta.join(", ")}
        </p>
      )}
      {podatki.brezLastnika.length > 0 && (
        <p className="rounded-lg bg-amber-100 p-3 text-lg text-amber-900 print:hidden">
          <b>{B.seznam.brezLastnika}:</b>{" "}
          {podatki.brezLastnika
            .map((n) => `${n.ime} (${n.datum.slice(8)}.${n.datum.slice(5, 7)}., ${n.vloga})`)
            .join(", ")}
        </p>
      )}
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      {podatki.vrstice.length === 0 ? (
        <p className="text-lg text-gray-600">{B.seznam.prazno}</p>
      ) : (
        <>
        <p className="text-gray-700 print:hidden">{B.seznam.kljukicaNamig}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-lg telefon:block">
            <thead className="bg-gray-100 text-left telefon:hidden">
              <tr>
                <th className="p-2">{B.seznam.surovina}</th>
                <th className="p-2 text-right">{B.seznam.potrebno}</th>
                <th className="p-2 text-right">{B.seznam.imamo}</th>
                <th className="p-2 text-right">{B.seznam.manjka}</th>
                <th className="p-2 text-right">{B.seznam.naroci}</th>
              </tr>
            </thead>
            <tbody className="telefon:block">
              {podatki.vrstice.map((v) => (
                <tr key={v.kljuc} className="border-t border-gray-300 align-middle telefon:block telefon:py-2">
                  <td className="p-2 font-semibold telefon:block">{v.ime}</td>
                  <td data-oznaka={B.seznam.potrebno} className={celica}>
                    <div>
                      {izpisKolicine(v.kolicina, v.enota)}
                      {v.prej > 0 && <span className="block text-sm text-gray-600">{B.seznam.prej(izpisKolicine(v.prej, v.enota))}</span>}
                    </div>
                  </td>
                  <td data-oznaka={B.seznam.imamo} className={`${celica} telefon:items-center`}>
                    <span className="inline-flex items-center justify-end gap-2">
                    <input
                      type="checkbox"
                      checked={!!imamo[v.kljuc]}
                      onChange={(e) => setImamo({ ...imamo, [v.kljuc]: e.target.checked })}
                      aria-label={`${B.seznam.imamoKljukica}: ${v.ime}`}
                      className="h-7 w-7 shrink-0 accent-green-800"
                    />
                    {v.surovinaId ? (
                      <>
                        <input
                          inputMode="decimal"
                          defaultValue={zalogaVnos(v)}
                          aria-label={`${B.seznam.imamo}: ${v.ime}`}
                          onBlur={(e) => e.target.value !== zalogaVnos(v) && shrani(v.surovinaId!, e.target.value)}
                          className="h-14 w-24 rounded-lg border border-gray-300 px-2 text-right text-lg lg:h-11"
                        />
                        <span className="text-base text-gray-600">{v.enota === "g" ? "kg" : "kos"}</span>
                      </>
                    ) : (
                      <span className="text-sm text-gray-500">{B.seznam.brezPovezave}</span>
                    )}
                    </span>
                  </td>
                  <td data-oznaka={B.seznam.manjka} className={celica}>{v.manjka > 0 ? izpisKolicine(v.manjka, v.enota) : "–"}</td>
                  <td data-oznaka={B.seznam.naroci} className={`${celica} font-bold`}>
                    <div>
                      <span className="text-2xl">{v.naroci > 0 ? izpisKolicine(v.naroci, v.enota) : "–"}</span>
                      {v.pakiranje && v.pakiranj ? (
                        <span className="block text-sm font-normal text-gray-600">
                          {v.pakiranj} × {izpisKolicine(v.pakiranje, v.enota)}
                        </span>
                      ) : null}
                      {v.naroci > 0 && !v.pakiranje && v.surovinaId && (
                        <span className="block text-sm font-normal text-amber-900">{B.seznam.brezPakiranja}</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">
            {B.seznam.seznamZaNarocilo} ({zaNarociti.length})
          </h2>
          {zaNarociti.length === 0 ? (
            <p className="text-lg text-gray-600">{B.seznam.nicZaNarociti}</p>
          ) : (
            <ul className="flex flex-col text-lg">
              {zaNarociti.map((v) => (
                <li key={v.kljuc} className="flex items-baseline justify-between gap-3 border-t border-gray-300 py-2">
                  <span className="font-semibold">{v.ime}</span>
                  <span className="text-right font-bold tabular-nums">
                    {izpisKolicine(v.kolicina, v.enota)}
                    {v.pakiranje && v.pakiranj ? (
                      <span className="block text-sm font-normal text-gray-600">
                        {v.pakiranj} × {izpisKolicine(v.pakiranje, v.enota)}
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        </>
      )}

      {podatki.oprema.length > 0 && (
        <section className="flex flex-col gap-2 print:hidden">
          <h2 className="text-xl font-bold">{B.oprema.zasedenost}</h2>
          <ul className="flex flex-col">
            {podatki.oprema.map((z) => {
              const prevec = z.minute > z.naVoljoMin;
              return (
                <li key={`${z.datum}${z.opremaId}`} className={`border-t border-gray-300 py-2 text-lg ${prevec ? "bg-red-100 px-2 font-semibold text-red-900" : ""}`}>
                  {z.datum.slice(8)}.{z.datum.slice(5, 7)}., {z.ime}: {B.oprema.ure(z.minute / 60, z.naVoljoMin / 60)}
                  {prevec && ` – ${B.oprema.prezasedeno}`}
                  {z.nadomestek && `, ${B.oprema.uporabi(z.nadomestek)}`}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2 print:hidden">
        {podatki.smePotrditi && podatki.stanje !== "nepotrjen" && (
          <button type="button" disabled={poteka} onClick={potrdi} className={`${gumb} bg-gray-200`}>
            <CheckCircle2 size={22} /> {B.seznam.potrdiZnova}
          </button>
        )}
        <button type="button" disabled={zaNarociti.length === 0} onClick={kopiraj} className={`${gumb} bg-gray-200`}>
          <Copy size={22} /> {kopirano ? B.seznam.kopirano : B.seznam.kopiraj}
        </button>
        <button type="button" disabled={zaNarociti.length === 0} onClick={deli} className={`${gumb} bg-gray-200`}>
          <Share2 size={22} /> {B.seznam.deli}
        </button>
        <button type="button" onClick={() => window.print()} className={`${gumb} bg-gray-200`}>
          <Printer size={22} /> {B.seznam.natisni}
        </button>
      </div>

      {podatki.prejem?.prejeto && (
        <p className="rounded-xl bg-green-100 p-3 text-lg font-semibold text-green-900 print:hidden">
          {B.seznam.prejetoOb(datumCas(podatki.prejem.prejeto))}
        </p>
      )}
      {podatki.prejem && !podatki.prejem.prejeto && podatki.smePrejeti && podatki.prejem.vrstice.length > 0 && (
        <details className="rounded-xl border-2 border-green-800 p-3 print:hidden">
          <summary className="min-h-14 cursor-pointer text-xl font-bold text-green-900">{B.seznam.prejem}</summary>
          <p className="my-2 text-gray-700">{B.seznam.prejemPojasnilo}</p>
          <ul className="flex flex-col gap-2">
            {podatki.prejem.vrstice.map((v) => (
              <li key={v.kljuc}>
                <label className="flex items-center justify-between gap-3 text-lg">
                  <b>{v.ime}</b>
                  <span className="flex shrink-0 items-center gap-1">
                    <input
                      inputMode="decimal"
                      value={prejeto[v.surovinaId!] ?? ""}
                      onChange={(e) => setPrejeto({ ...prejeto, [v.surovinaId!]: e.target.value })}
                      className="h-14 w-24 rounded-lg border border-gray-300 px-2 text-right text-lg lg:h-11"
                    />
                    <span className="w-8 text-base text-gray-600">{v.enota === "g" ? "kg" : "kos"}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={poteka}
            onClick={() =>
              zacni(async () => {
                const r = await shraniPrejemAkcija(podatki.teden, podatki.prejem!.potrditevId, prejeto);
                setNapaka(r.ok ? null : r.napaka);
                router.refresh();
              })
            }
            className={`${gumb} mt-3 bg-green-800 text-white`}
          >
            <CheckCircle2 size={22} /> {B.seznam.prejemShrani}
          </button>
        </details>
      )}

      {podatki.potrditve.length > 0 && (
        <details className="print:hidden">
          <summary className="min-h-14 cursor-pointer content-center text-lg font-semibold lg:min-h-11">{B.seznam.zgodovina} ({podatki.potrditve.length})</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {podatki.potrditve.map((p) => {
              const s = p.posnetek as PosnetekSeznama;
              return (
                <li key={p.id} className="border-t border-gray-300 pt-2">
                  <div className="font-semibold">
                    {datumCas(p.potrjeno)}, {p.potrdil ?? "?"}, {s.naloge.length} {B.seznam.nalog}
                  </div>
                  <ul className="mt-1 text-gray-800">
                    {s.vrstice.filter((v) => v.naroci > 0).map((v) => (
                      <li key={v.kljuc}>
                        {v.ime}: {izpisKolicine(v.naroci, v.enota)}
                      </li>
                    ))}
                    {s.vrstice.every((v) => v.naroci === 0) && <li className="text-gray-600">{B.seznam.nicZaNarociti}</li>}
                  </ul>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {podatki.smePotrditi && podatki.stanje === "nepotrjen" && (
        <SpodnjaVrstica razred="print:hidden">
          <button type="button" disabled={poteka} onClick={potrdi} className={`${gumb} flex-1 justify-center bg-green-800 text-white lg:flex-none lg:px-10`}>
            <CheckCircle2 size={22} /> {B.seznam.potrdi}
          </button>
        </SpodnjaVrstica>
      )}
    </div>
  );
}
