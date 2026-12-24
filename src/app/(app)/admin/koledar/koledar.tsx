"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { useB } from "@/components/jezik";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { dodajDni, danVTednu } from "@/lib/datum";
import { isci } from "@/lib/iskanje";
import { VRSTE_ZAPRTIJ, type VrstaZaprtja, type Zaprtje } from "@/lib/podatki/tipi";
import { ZAPIRA, zaprtjaNaDan } from "@/lib/zaprtja";
import { dodajZaprtjeAkcija, prekliciZaprtjeAkcija, type Rezultat } from "./akcije";

const polje = "h-10 min-w-0 rounded-xl border border-gray-300 bg-white px-3 text-lg";
const razdelek = "flex flex-col gap-3 border-t border-gray-300 pt-4";
const dan = (d: string) => new Intl.DateTimeFormat("sl-SI", { timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const prviVMesecu = (d: string) => `${d.slice(0, 7)}-01`;
const dniMed = (od: string, do_: string) => Math.round((Date.parse(do_) - Date.parse(od)) / 86_400_000) + 1;

export function Koledar({ zaprtja, danes }: { zaprtja: Zaprtje[]; danes: string }) {
  const B = useB();
  const router = useRouter();
  const [mesec, setMesec] = useState(prviVMesecu(danes));
  const [od, setOd] = useState("");
  const [do_, setDo] = useState("");
  const [vrsta, setVrsta] = useState<VrstaZaprtja>("zaprto");
  const [opis, setOpis] = useState("");
  const [iskanje, setIskanje] = useState("");
  const [napaka, setNapaka] = useState<string | null>(null);
  const [obvestilo, setObvestilo] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  const izvedi = (fn: () => Promise<Rezultat>, potem?: () => void) =>
    zacni(async () => {
      const r = await fn();
      if (!r.ok) return setNapaka(r.napaka);
      setNapaka(null);
      setObvestilo(r.prestavljene ? B.koledar.prestavljene(r.prestavljene.st, dan(r.prestavljene.na)) : null);
      potem?.();
      router.refresh();
    });

  // prvi pritisk: en dan; drugi: obdobje do tega dne; tretji: znova en dan
  const izberi = (d: string) => {
    if (!od || (do_ && do_ !== od)) {
      setOd(d);
      setDo(d);
    } else {
      setOd(d < od ? d : od);
      setDo(d < od ? od : d);
    }
  };

  const zacetek = mesec;
  const mesecNaprej = dodajDni(zacetek, 31).slice(0, 7) + "-01";
  const mesecNazaj = prviVMesecu(dodajDni(zacetek, -1));
  const dniMeseca = dniMed(zacetek, dodajDni(mesecNaprej, -1));
  const celice = [
    ...Array.from({ length: danVTednu(zacetek) - 1 }, () => null),
    ...Array.from({ length: dniMeseca }, (_, i) => dodajDni(zacetek, i)),
  ];
  const naslovMeseca = new Intl.DateTimeFormat(B.locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${zacetek}T12:00:00Z`));
  const puscica = "flex h-10 w-10 items-center justify-center rounded-xl bg-gray-200";

  const barva = (d: string) => {
    const na = zaprtjaNaDan(zaprtja, d);
    if (na.some((z) => ZAPIRA.includes(z.vrsta))) return "bg-red-100 text-red-900";
    return na.length ? "bg-amber-100 text-amber-900" : "";
  };
  const vOpisu = (z: Zaprtje) => `${B.koledar.vrste[z.vrsta]} ${z.opis}`;
  const seznam = isci(zaprtja, iskanje, vOpisu);

  return (
    <div className="flex flex-col gap-4">
      <section className={razdelek}>
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label={B.koledar.prejsnjiMesec} onClick={() => setMesec(mesecNazaj)} className={puscica}>
            <ChevronLeft size={22} />
          </button>
          <h2 className="text-xl font-bold first-letter:uppercase">{naslovMeseca}</h2>
          <button type="button" aria-label={B.koledar.naslednjiMesec} onClick={() => setMesec(mesecNaprej)} className={puscica}>
            <ChevronRight size={22} />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-base font-semibold text-gray-600">
          {B.fiksne.dnevi.map((ime) => (
            <span key={ime}>{ime.slice(0, 3)}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {celice.map((d, i) => {
            if (!d) return <span key={`p${i}`} />;
            const izbran = !!od && d >= od && d <= do_;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={izbran}
                aria-label={dan(d)}
                onClick={() => izberi(d)}
                className={`relative min-h-10 min-w-0 rounded-xl border text-base font-semibold ${
                  izbran ? "border-green-800 bg-green-800 text-white" : `border-gray-300 ${barva(d) || "bg-white"}`
                } ${d === danes && !izbran ? "ring-2 ring-green-800" : ""}`}
              >
                {Number(d.slice(8))}
              </button>
            );
          })}
        </div>
        <ul className="flex flex-wrap gap-3 text-base text-gray-600">
          <li className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-red-100 ring-1 ring-red-300" /> {B.koledar.vrste.zaprto} / {B.koledar.vrste.praznik}</li>
          <li className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-100 ring-1 ring-amber-300" /> {B.koledar.vrste.dogodek} / {B.koledar.vrste.drugo}</li>
        </ul>

        <h3 className="text-xl font-bold">{B.koledar.izbrano}</h3>
        {!od && <p className="text-lg text-gray-600">{B.koledar.nicIzbrano}</p>}
        <div className="flex flex-wrap gap-2">
          {([["od", od, setOd], ["do", do_, setDo]] as const).map(([k, v, set]) => (
            <label key={k} className="flex flex-1 flex-col text-base font-semibold text-gray-700">
              {B.koledar[k]}
              <input type="date" value={v} onChange={(e) => set(e.target.value)} className={polje} />
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-4" role="group" aria-label={B.koledar.vrsta}>
          {VRSTE_ZAPRTIJ.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={vrsta === v}
              onClick={() => setVrsta(v)}
              className={`min-h-10 rounded-xl text-base font-semibold ${vrsta === v ? "bg-green-800 text-white" : "bg-gray-200"}`}
            >
              {B.koledar.vrste[v]}
            </button>
          ))}
        </div>
        <input value={opis} maxLength={120} onChange={(e) => setOpis(e.target.value)} placeholder={B.koledar.opis} aria-label={B.koledar.opis} className={polje} />
        {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
        {obvestilo && <p role="status" className="rounded-lg bg-amber-100 p-3 text-lg text-amber-900">{obvestilo}</p>}
        <SpodnjaVrstica>
          <button
            type="button"
            disabled={poteka || !od}
            onClick={() =>
              izvedi(
                () => dodajZaprtjeAkcija({ od, do_: do_ || od, vrsta, opis }),
                () => {
                  setOd("");
                  setDo("");
                  setOpis("");
                },
              )
            }
            className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-green-800 px-4 text-lg font-bold text-white disabled:opacity-40"
          >
            <Plus size={22} /> {B.koledar.dodaj}
          </button>
        </SpodnjaVrstica>
      </section>

      <section className={razdelek}>
        <h2 className="text-xl font-bold">{B.koledar.seznam}</h2>
        <IskalnoPolje vrednost={iskanje} naSpremembo={setIskanje} besedilo={B.koledar.iskanje} />
        {zaprtja.length === 0 && <p className="text-lg text-gray-600">{B.koledar.ni}</p>}
        {zaprtja.length > 0 && seznam.length === 0 && <p className="text-lg text-gray-600">{B.koledar.niZadetkov}</p>}
        {seznam.map((z) => (
          <div key={z.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-2 text-lg">
            <button type="button" onClick={() => { setMesec(prviVMesecu(z.od)); setOd(z.od); setDo(z.do_); }} className="flex min-w-0 flex-1 flex-col text-left">
              <span className="font-semibold">
                {dan(z.od)}
                {z.do_ !== z.od && `–${dan(z.do_)}`}, {B.koledar.dnevi(dniMed(z.od, z.do_))}
              </span>
              <span className="text-base text-gray-600">{[B.koledar.vrste[z.vrsta], z.opis].filter(Boolean).join(": ")}</span>
            </button>
            <button
              type="button"
              disabled={poteka}
              aria-label={`${B.koledar.preklici}: ${vOpisu(z)}`}
              onClick={() => izvedi(() => prekliciZaprtjeAkcija(z.id))}
              className="flex min-h-10 items-center justify-center rounded-xl bg-gray-200 px-4 text-red-800 disabled:opacity-40"
            >
              <Trash2 size={20} />
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
