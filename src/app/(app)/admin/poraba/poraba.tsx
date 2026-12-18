"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { preslikavaAkcija } from "./akcije";
import { Download } from "lucide-react";
import { useB } from "@/components/jezik";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { isci } from "@/lib/iskanje";
import { vCsv } from "@/lib/csv";
import type { PodatkiPorabe } from "@/lib/poraba-streznik";

const MAX_VRSTIC = 100;
const stevilo = (n: number) => new Intl.NumberFormat("sl-SI", { maximumFractionDigits: 2 }).format(n);

function prenesi(ime: string, vsebina: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([vsebina], { type: "text/csv;charset=utf-8" }));
  a.download = ime;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function Poraba({ podatki }: { podatki: PodatkiPorabe }) {
  const B = useB();
  const [iskanje, setIskanje] = useState("");
  const izdelki = useMemo(() => isci(podatki.izdelki, iskanje, (x) => x.ime), [podatki.izdelki, iskanje]);
  const surovine = useMemo(() => isci(podatki.surovine, iskanje, (x) => x.ime), [podatki.surovine, iskanje]);
  const gumb = "flex min-h-11 items-center gap-2 rounded-lg bg-gray-200 px-3 text-base font-semibold";

  if (podatki.meseci.length === 0) return <p className="text-lg text-gray-600">{B.poraba.brezProdaje}</p>;
  return (
    <div className="flex flex-col gap-4">
      <p className={`rounded-lg p-3 text-lg font-semibold ${podatki.pokritje < 0.5 ? "bg-amber-100 text-amber-900" : "bg-green-100 text-green-900"}`}>
        {B.poraba.pokritje(Math.round(podatki.pokritje * 100), podatki.meseci.length)}
      </p>
      <IskalnoPolje vrednost={iskanje} naSpremembo={setIskanje} besedilo={B.poraba.isci} />

      <div className="flex flex-col gap-2 rounded-xl border border-gray-300 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-2xl font-bold">{B.poraba.izdelki} ({izdelki.length})</h2>
          <button
            type="button"
            className={gumb}
            onClick={() =>
              prenesi(
                "poraba-izdelkov.csv",
                vCsv(["izdelek", "kg_na_teden", "embalaza", "enot_na_teden", "najvec_zaloga", ...podatki.meseci.map((m) => `kg_${m}`)],
                  podatki.izdelki.flatMap((x) => (x.embalaze.length ? x.embalaze : [{ ime: "", naTeden: 0, najvec: null }]).map((e) => [x.ime, x.kgNaTeden, e.ime, e.naTeden, e.najvec, ...podatki.meseci.map((m) => Math.round((x.poMesecih[m] ?? 0) * 100) / 100)]))),
              )
            }
          >
            <Download size={18} /> CSV
          </button>
        </div>
        <p className="text-lg text-gray-700">{B.poraba.izdelkiOpis}</p>
        <ul className="flex flex-col gap-2">
          {izdelki.slice(0, MAX_VRSTIC).map((x) => (
            <li key={x.receptId} className="rounded-lg bg-gray-50 p-3 text-lg">
              <span className="font-semibold">{x.ime}</span> · {stevilo(x.kgNaTeden)} kg/{B.poraba.teden}
              {x.embalaze.map((e) => (
                <span key={e.ime} className="block text-gray-700">
                  {e.ime}: {stevilo(e.naTeden)}/{B.poraba.teden}{e.najvec !== null ? ` · ${B.poraba.najvec} ${stevilo(e.najvec)}` : ""}
                </span>
              ))}
            </li>
          ))}
        </ul>
        {izdelki.length > MAX_VRSTIC && <p className="text-lg text-gray-600">{B.poraba.dalje(izdelki.length - MAX_VRSTIC)}</p>}
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-gray-300 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-2xl font-bold">{B.poraba.surovine} ({surovine.length})</h2>
          <button
            type="button"
            className={gumb}
            onClick={() =>
              prenesi(
                "poraba-surovin.csv",
                vCsv(["surovina", "enota", "na_teden", ...podatki.meseci],
                  podatki.surovine.map((x) => [x.ime, x.enota === "g" ? "kg" : "kos", x.enota === "g" ? x.naTeden / 1000 : x.naTeden, ...podatki.meseci.map((m) => { const v = x.poMesecih[m] ?? 0; return Math.round((x.enota === "g" ? v / 1000 : v) * 100) / 100; })])),
              )
            }
          >
            <Download size={18} /> CSV
          </button>
        </div>
        <ul className="flex flex-col gap-2">
          {surovine.slice(0, MAX_VRSTIC).map((x) => (
            <li key={x.surovinaId} className="rounded-lg bg-gray-50 p-3 text-lg">
              <span className="font-semibold">{x.ime}</span> · {x.enota === "g" ? `${stevilo(x.naTeden / 1000)} kg` : `${stevilo(x.naTeden)} ${B.poraba.kos}`}/{B.poraba.teden}
            </li>
          ))}
        </ul>
        {surovine.length > MAX_VRSTIC && <p className="text-lg text-gray-600">{B.poraba.dalje(surovine.length - MAX_VRSTIC)}</p>}
      </div>

      {(podatki.nepokriteJedi.length > 0 || podatki.nepoznaneSestavine.length > 0 || podatki.izlocene.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Seznam naslov={B.poraba.nepokriteJedi} opis={B.poraba.nepokriteOpis} vrstice={podatki.nepokriteJedi} />
          <Preslikava vrstice={podatki.nepoznaneSestavine} izbire={podatki.izbire} izlocene={podatki.izlocene} />
        </div>
      )}
    </div>
  );
}

function Seznam({ naslov, opis, vrstice }: { naslov: string; opis: string; vrstice: { ime: string; vrednost: number }[] }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-gray-300 p-4">
      <h2 className="text-2xl font-bold">{naslov}</h2>
      <p className="text-lg text-gray-700">{opis}</p>
      <ul className="text-lg">
        {vrstice.map((v) => (
          <li key={v.ime}>{v.ime} · {stevilo(v.vrednost)} €</li>
        ))}
      </ul>
    </div>
  );
}

function Preslikava({ vrstice, izbire, izlocene }: { vrstice: PodatkiPorabe["nepoznaneSestavine"]; izbire: PodatkiPorabe["izbire"]; izlocene: string[] }) {
  const B = useB();
  const router = useRouter();
  const [caka, zacni] = useTransition();
  const [napaka, setNapaka] = useState("");
  const nastavi = (ime: string, cilj: string) =>
    zacni(async () => {
      const r = await preslikavaAkcija(ime, cilj);
      setNapaka(r.ok ? "" : (r.napaka ?? ""));
      if (r.ok) router.refresh();
    });
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-gray-300 p-4">
      <h2 className="text-2xl font-bold">{B.poraba.nepoznane}</h2>
      <p className="text-lg text-gray-700">{B.poraba.nepoznaneOpis}</p>
      {napaka && <p className="text-lg font-semibold text-red-700">{napaka}</p>}
      <ul className="flex flex-col gap-3 text-lg">
        {vrstice.map((v) => (
          <li key={v.ime} className="flex flex-col gap-1">
            <span>{v.ime} · {stevilo(v.vrednost)} €</span>
            <div className="flex gap-2">
              <select className="min-h-11 flex-1 rounded-lg border border-gray-300 bg-white px-2 text-base" value={v.cilj} disabled={caka} onChange={(e) => nastavi(v.ime, e.target.value)}>
                <option value="">{B.poraba.neIzbrano}</option>
                {izbire.map((i) => (
                  <option key={i.vrednost} value={i.vrednost}>{i.ime}</option>
                ))}
              </select>
              <button type="button" disabled={caka} aria-label={B.poraba.izloci} title={B.poraba.izloci} className="min-h-11 min-w-11 rounded-lg bg-gray-200 text-xl font-bold" onClick={() => nastavi(v.ime, "x")}>
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>
      {izlocene.length > 0 && (
        <details className="text-lg">
          <summary className="cursor-pointer font-semibold">{B.poraba.izlocene(izlocene.length)}</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {izlocene.map((ime) => (
              <li key={ime} className="flex items-center gap-2">
                <span className="flex-1">{ime}</span>
                <button type="button" disabled={caka} className="min-h-11 rounded-lg bg-gray-200 px-3 text-base font-semibold" onClick={() => nastavi(ime, "")}>{B.poraba.vrni}</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
