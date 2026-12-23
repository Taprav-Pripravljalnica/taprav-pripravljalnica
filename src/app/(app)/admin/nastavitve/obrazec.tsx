"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown } from "lucide-react";
import { useB } from "@/components/jezik";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { PRIVZETI_MAIL } from "@/lib/nabava";
import type { MailNabave, Nastavitve } from "@/lib/podatki/tipi";
import { shraniNastavitveAkcija } from "./akcije";

const polje = "h-10 w-40 rounded-xl border border-gray-300 px-3 text-lg";
const poljeSiroko = "min-h-10 w-full rounded-xl border border-gray-300 px-3 text-lg";
const sv = (n: number) => String(n).replace(".", ",");

type Sklop = "nabava" | "plan" | "stroski" | "aplikacija";

function ZlozljivSklop({ id, naslov, povzetek, odprt, preklopi, children }: { id: Sklop; naslov: string; povzetek: string; odprt: boolean; preklopi: (id: Sklop) => void; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 rounded-2xl border border-gray-300">
      <button type="button" aria-expanded={odprt} onClick={() => preklopi(id)} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-left">
        <span className="flex min-w-0 flex-col">
          <span className="text-lg font-semibold">{naslov}</span>
          {!odprt && <span className="truncate text-base text-gray-700">{povzetek}</span>}
        </span>
        <ChevronDown size={24} className={`shrink-0 transition-transform ${odprt ? "rotate-180" : ""}`} />
      </button>
      {odprt && <div className="flex flex-col gap-4 px-4 pb-4">{children}</div>}
    </section>
  );
}

export function ObrazecNastavitev({ zacetne }: { zacetne: Nastavitve }) {
  const B = useB();
  const router = useRouter();
  const [urna, setUrna] = useState(sv(zacetne.urnaPostavkaEur));
  const [rezija, setRezija] = useState(sv(zacetne.rezijaPct));
  const [pavsal, setPavsal] = useState(sv(zacetne.embalazaPavsalEur ?? 0));
  const [napaka, setNapaka] = useState<string | null>(null);
  const [shranjeno, setShranjeno] = useState(false);
  const [dni, setDni] = useState(sv(zacetne.opozoriloRokDni ?? 2));
  const [ure, setUre] = useState(sv(zacetne.maxUrNaDan ?? 6));
  const [meja, setMeja] = useState(sv(zacetne.mejaSkupineDni ?? 5));
  const [ciscenje, setCiscenje] = useState(sv(zacetne.ciscenjeMin ?? 5));
  const [delovni, setDelovni] = useState(zacetne.delovniDnevi ?? [1, 2, 3, 4, 5]);
  const [javi, setJavi] = useState(zacetne.javiTezavo !== false);
  const [mail, setMail] = useState<MailNabave>(zacetne.nabava ?? PRIVZETI_MAIL);
  const uredi = (k: keyof MailNabave, v: string) => { setMail((m) => ({ ...m, [k]: v })); setShranjeno(false); };
  const [poteka, zacni] = useTransition();
  const [odprt, setOdprt] = useState<Sklop | null>(null);
  const preklopi = (id: Sklop) => setOdprt((o) => (o === id ? null : id));
  // povezava /admin/nastavitve#nabava odpre sklop z mailom
  // eslint-disable-next-line react-hooks/set-state-in-effect -- hash je znan šele v brskalniku
  useEffect(() => { if (window.location.hash === "#nabava") setOdprt("nabava"); }, []);
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <ZlozljivSklop id="nabava" naslov={B.nastavitve.nabavaNaslov} povzetek={mail.naslov || B.nastavitve.brezNaslova} odprt={odprt === "nabava"} preklopi={preklopi}>
        <label className="flex flex-col gap-1 text-lg">
          {B.nastavitve.nabavaPrejemnik}
          <input type="email" inputMode="email" value={mail.naslov} onChange={(e) => uredi("naslov", e.target.value)} className={poljeSiroko} />
        </label>
        <label className="flex flex-col gap-1 text-lg">
          {B.nastavitve.nabavaZadeva}
          <input value={mail.zadeva} onChange={(e) => uredi("zadeva", e.target.value)} className={poljeSiroko} />
          <span className="text-base text-gray-700">{B.nastavitve.nabavaZadevaPojasnilo}</span>
        </label>
        <label className="flex flex-col gap-1 text-lg">
          {B.nastavitve.nabavaPozdrav}
          <textarea rows={3} value={mail.pozdrav} onChange={(e) => uredi("pozdrav", e.target.value)} className={`${poljeSiroko} py-2`} />
        </label>
        <label className="flex flex-col gap-1 text-lg">
          {B.nastavitve.nabavaPodpis}
          <textarea rows={3} value={mail.podpis} onChange={(e) => uredi("podpis", e.target.value)} className={`${poljeSiroko} py-2`} />
        </label>
      </ZlozljivSklop>
      <ZlozljivSklop id="stroski" naslov={B.nastavitve.sklopStroski} povzetek={B.nastavitve.povzetekStroski(urna, rezija)} odprt={odprt === "stroski"} preklopi={preklopi}>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.nastavitve.urna}
        <input inputMode="decimal" value={urna} onChange={(e) => { setUrna(e.target.value); setShranjeno(false); }} className={`${polje} font-normal`} />
      </label>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.nastavitve.rezija}
        <input inputMode="decimal" value={rezija} onChange={(e) => { setRezija(e.target.value); setShranjeno(false); }} className={`${polje} font-normal`} />
      </label>
      <p className="text-gray-700">{B.nastavitve.pojasnilo}</p>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.nastavitve.pavsal}
        <input inputMode="decimal" value={pavsal} onChange={(e) => { setPavsal(e.target.value); setShranjeno(false); }} className={`${polje} font-normal`} />
      </label>
      <p className="text-gray-700">{B.nastavitve.pavsalPojasnilo}</p>
      </ZlozljivSklop>
      <ZlozljivSklop id="plan" naslov={B.nastavitve.sklopPlan} povzetek={B.nastavitve.povzetekPlan(delovni.length, ure)} odprt={odprt === "plan"} preklopi={preklopi}>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.zaloga.dniPrej}
        <input inputMode="numeric" value={dni} onChange={(e) => { setDni(e.target.value); setShranjeno(false); }} className={`${polje} font-normal`} />
      </label>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.osnutek.maxUr}
        <input inputMode="decimal" value={ure} onChange={(e) => { setUre(e.target.value); setShranjeno(false); }} className={`${polje} font-normal`} />
      </label>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.nastavitve.ciscenje}
        <input inputMode="decimal" value={ciscenje} onChange={(e) => { setCiscenje(e.target.value); setShranjeno(false); }} className={`${polje} font-normal`} />
      </label>
      <p className="text-gray-700">{B.nastavitve.ciscenjePojasnilo}</p>
      <label className="flex flex-col gap-1 text-lg font-semibold">
        {B.osnutek.mejaSkupine}
        <input inputMode="numeric" value={meja} onChange={(e) => { setMeja(e.target.value); setShranjeno(false); }} className={`${polje} font-normal`} />
      </label>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-lg font-semibold">{B.osnutek.delovniDnevi}</legend>
        <div className="flex flex-wrap gap-x-4">
          {B.fiksne.dnevi.map((ime, i) => (
            <label key={ime} className="flex min-h-10 items-center gap-2 text-lg">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={delovni.includes(i + 1)}
                onChange={(e) => { setDelovni((d) => (e.target.checked ? [...d, i + 1] : d.filter((x) => x !== i + 1))); setShranjeno(false); }}
              />
              {ime}
            </label>
          ))}
        </div>
      </fieldset>
      </ZlozljivSklop>
      <ZlozljivSklop id="aplikacija" naslov={B.nastavitve.sklopAplikacija} povzetek={B.nastavitve.povzetekJavi(javi)} odprt={odprt === "aplikacija"} preklopi={preklopi}>
      <label className="flex min-h-10 items-center gap-2 text-lg">
        <input type="checkbox" className="h-5 w-5" checked={javi} onChange={(e) => { setJavi(e.target.checked); setShranjeno(false); }} />
        {B.nastavitve.javiTezavo}
      </label>
      </ZlozljivSklop>
      <SpodnjaVrstica>
        <div className="flex w-full flex-col gap-2">
          {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
          {shranjeno && (
            <p className="flex items-center gap-2 rounded-xl bg-green-100 p-3 text-lg font-semibold text-green-900">
              <CheckCircle2 size={24} /> {B.nastavitve.shranjeno}
            </p>
          )}
          <button
            type="button"
            disabled={poteka}
            onClick={() =>
              zacni(async () => {
                const r = await shraniNastavitveAkcija({ urnaPostavkaEur: urna, rezijaPct: rezija, embalazaPavsalEur: pavsal, ciscenjeMin: ciscenje, opozoriloRokDni: dni, maxUrNaDan: ure, mejaSkupineDni: meja, delovniDnevi: delovni, javiTezavo: javi, nabava: mail });
                if (!r.ok) return setNapaka(r.napaka);
                setNapaka(null);
                setShranjeno(true);
                router.refresh();
              })
            }
            className="min-h-12 rounded-xl bg-green-800 px-4 text-lg font-bold text-white disabled:opacity-40"
          >
            {B.nastavitve.shrani}
          </button>
        </div>
      </SpodnjaVrstica>
    </div>
  );
}
