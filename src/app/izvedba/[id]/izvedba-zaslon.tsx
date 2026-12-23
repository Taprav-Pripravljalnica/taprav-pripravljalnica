"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CheckCircle2, WifiOff } from "lucide-react";
import { useB } from "@/components/jezik";
import { cakanjeVOzadju, casiPoFazah, formatCas, type Dogodek } from "@/lib/izvedba";
import { predolgCas, predolgoBrezPritiska, standardIzvedbe, standardKoraka } from "@/lib/standard";
import { alarm } from "@/lib/alarm";
import type { IzvedbaPodatki, MoznostiOdpisa, Odpis, ReceptVsebina, Oprema } from "@/lib/podatki/tipi";
import { pogojVelja, preracunaj, razlogCakanja } from "@/lib/preracun";
import { useIzvedba } from "./use-izvedba";
import { ZaslonPripravi } from "./zaslon-pripravi";
import { ZaslonDelo } from "./zaslon-delo";
import { ZaslonZakljucek, type VnosZakljucka } from "./zaslon-zakljucek";
import { CakanjeVOzadju, PavzaPrekrivalo } from "./pavza";

const naStrani = () => true;
const naStrezniku = () => false;
const brezNarocnine = () => () => {};

export interface SkupnoIzvedbe {
  izvedba: IzvedbaPodatki;
  recept: ReceptVsebina;
  odpisi: Odpis[];
  oprema: Oprema[];
  moznostiOdpisa: MoznostiOdpisa;
  admin: boolean;
  smeUrejati: boolean;
  sodelavci: { id: string; ime: string }[];
}

export function IzvedbaZaslon(props: SkupnoIzvedbe & { dnevnik: Dogodek[]; casStreznika: number }) {
  // Stanje je shranjeno v napravi, zato se zaslon izriše šele v brskalniku.
  const vBrskalniku = useSyncExternalStore(brezNarocnine, naStrani, naStrezniku);
  if (!vBrskalniku) return <p className="p-4 text-xl">…</p>;
  return <Izvedba {...props} />;
}

function Izvedba({ izvedba, recept: izvirniRecept, dnevnik, odpisi: zacetniOdpisi, oprema, moznostiOdpisa, casStreznika, admin, smeUrejati, sodelavci }: SkupnoIzvedbe & {
  dnevnik: Dogodek[];
  casStreznika: number;
}) {
  const B = useB();
  const iz = useIzvedba(izvedba.id, izvedba.zacetek, dnevnik, casStreznika);
  const [odpisi, setOdpisi] = useState(zacetniOdpisi);
  // Vpisano na zaključku je tu, da preživi »Prejšnji korak« in vrnitev.
  const vnosZakljucka = useState<VnosZakljucka>({});
  // Popravljena besedila korakov (shortcut: veljajo do ponovnega nalaganja, nova verzija je že shranjena)
  const [popravki, setPopravki] = useState<Record<number, string>>({});
  const recept = useMemo(
    () => ({ ...izvirniRecept, koraki: izvirniRecept.koraki.map((k, i) => (i in popravki ? { ...k, besedilo: popravki[i] } : k)) }),
    [izvirniRecept, popravki],
  );
  const preracun = useMemo(() => preracunaj(recept, izvedba.narocilo), [recept, izvedba.narocilo]);
  // Koraki, ki pri tej količini veljajo (pogojni koraki so izpuščeni)
  const koraki = useMemo(
    () => recept.koraki.map((k, korakSt) => ({ ...k, korakSt })).filter((k) => pogojVelja(k.pogoj, preracun)),
    [recept, preracun],
  );
  const skupno = { izvedba, recept, odpisi, oprema, moznostiOdpisa, admin, sodelavci, smeUrejati, popraviBesedilo: (korakSt: number, t: string) => setPopravki((x) => ({ ...x, [korakSt]: t })), preracun, koraki, iz, dodanOdpis: (o: Odpis) => setOdpisi((x) => [...x, o]) };

  const { status } = iz.stanje;
  const vOzadju = cakanjeVOzadju(iz.stanje, iz.zdaj);
  const cakajoci = koraki.find((k) => k.korakSt === vOzadju?.korakSt);
  // En zvok, ko čas dela uide daleč čez običajnega (verjetno pozabljen »Končaj«).
  const std = useMemo(() => standardIzvedbe(recept, izvedba.narocilo, oprema).skupaj, [recept, izvedba.narocilo, oprema]);
  const predolgo = status === "delo" && predolgCas(casiPoFazah(iz.stanje, iz.zdaj, recept.koraki).skupaj, std);
  useEffect(() => {
    if (predolgo) alarm();
  }, [predolgo]);

  // Vrnitev po dolgem času brez pritiska (odprtje zaslona ali aplikacije): vpraša, ali je ves čas delal.
  const { zamik } = iz;
  const [vidnoOd, setVidnoOd] = useState(() => Date.now() + zamik);
  useEffect(() => {
    const obVidnosti = () => {
      if (document.visibilityState === "visible") setVidnoOd(Date.now() + zamik);
    };
    document.addEventListener("visibilitychange", obVidnosti);
    return () => document.removeEventListener("visibilitychange", obVidnosti);
  }, [zamik]);
  const stdKoraka = useMemo(
    () => standardKoraka(recept, izvedba.narocilo, iz.stanje.trenutniKorakSt, oprema),
    [recept, izvedba.narocilo, iz.stanje.trenutniKorakSt, oprema],
  );
  // »Da« zapiše pritisk, »Ne« premor: oboje vprašanje zapre.
  const vprasajVesCas =
    (status === "priprava" || status === "delo" || status === "zakljucek") &&
    !iz.stanje.vPavzi &&
    predolgoBrezPritiska(iz.zadnjiPritisk, vidnoOd, stdKoraka);

  return (
    <>
      {iz.zavrnjeno ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 bg-red-100 px-4 py-2 text-lg font-semibold text-red-900">
          <span className="flex-1">{B.izvedba.zavrnjeno(iz.zavrnjeno)}</span>
          <button type="button" onClick={iz.poskusiZnova} className="min-h-14 rounded-xl bg-red-800 px-6 text-lg font-bold text-white">
            {B.izvedba.poskusiZnova}
          </button>
        </div>
      ) : null}
      {!iz.povezava || iz.neposlanih > 3 ? (
        <p className="flex items-center gap-2 bg-amber-200 px-4 py-2 text-lg font-semibold text-amber-950">
          <WifiOff size={22} /> {B.izvedba.brezPovezave(iz.neposlanih)}
        </p>
      ) : null}

      {vOzadju && cakajoci && !iz.stanje.vPavzi && (
        <CakanjeVOzadju
          iz={iz}
          cakanje={vOzadju}
          faza={cakajoci.faza}
          razlog={razlogCakanja(iz.stanje.pavze.findLast((x) => x.vrsta === "cakanje")?.razlog ?? "", recept, preracun)}
        />
      )}

      {status === "priprava" && <ZaslonPripravi {...skupno} />}
      {status === "delo" && <ZaslonDelo {...skupno} />}
      {status === "zakljucek" && <ZaslonZakljucek {...skupno} vnos={vnosZakljucka} />}
      {(status === "koncano" || status === "preklicano") && (
        <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4 text-center">
          {status === "koncano" && <CheckCircle2 size={96} className="text-green-700" />}
          <h1 className="text-3xl font-bold">
            {status === "koncano" ? B.izvedba.koncano : B.izvedba.preklicano}
          </h1>
          <Link
            href="/"
            className="flex min-h-16 items-center rounded-2xl bg-green-800 px-8 text-2xl font-bold text-white"
          >
            {B.izvedba.naPlan}
          </Link>
        </main>
      )}

      {vprasajVesCas && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 md:items-center">
          <div role="alertdialog" aria-label={B.izvedba.vesCasNaslov} className="flex w-full max-w-xl flex-col gap-4 rounded-t-3xl bg-white p-4 md:rounded-3xl">
            <h2 className="text-2xl font-bold">{B.izvedba.vesCasNaslov}</h2>
            <p className="text-lg">{B.izvedba.vesCasZadnji(formatCas(iz.zdaj - iz.zadnjiPritisk))}</p>
            {/* »nadaljuj« brez premora ne spremeni stanja, šteje pa kot pritisk */}
            <button type="button" onClick={() => iz.dodaj({ vrsta: "nadaljuj" })} className="min-h-14 rounded-2xl bg-green-800 px-4 text-2xl font-bold text-white active:bg-green-900">
              {B.izvedba.vesCasDa}
            </button>
            <button type="button" onClick={iz.premorZaNazaj} className="min-h-14 rounded-2xl bg-gray-200 px-4 text-xl font-bold text-gray-900 active:bg-gray-300">
              {B.izvedba.vesCasNe}
            </button>
          </div>
        </div>
      )}

      {iz.stanje.vPavzi && (status === "priprava" || status === "delo" || status === "zakljucek") && (
        <PavzaPrekrivalo
          iz={iz}
          izvedbaId={izvedba.id}
          razlog={razlogCakanja(iz.stanje.vPavzi.razlog ?? "", recept, preracun)}
          naslednji={koraki[koraki.findIndex((k) => k.korakSt === iz.stanje.trenutniKorakSt) + 1]}
        />
      )}
    </>
  );
}

export type Skupno = SkupnoIzvedbe & {
  preracun: ReturnType<typeof preracunaj>;
  koraki: (ReceptVsebina["koraki"][number] & { korakSt: number })[];
  iz: ReturnType<typeof useIzvedba>;
  dodanOdpis: (o: Odpis) => void;
  popraviBesedilo: (korakSt: number, besedilo: string) => void;
};
