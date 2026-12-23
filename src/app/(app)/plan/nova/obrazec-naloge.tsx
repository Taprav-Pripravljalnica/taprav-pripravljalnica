"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useB } from "@/components/jezik";
import type { Recept } from "@/lib/podatki/tipi";
import { preracunaj, privzetoNarocilo, type Narocilo } from "@/lib/preracun";
import { IzbiraKolicine } from "@/components/izbira-kolicine";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { isci } from "@/lib/iskanje";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { dodajNalogo } from "../../plan-akcije";

const izbira = (aktivna: boolean) =>
  `min-h-14 rounded-lg px-2 text-center text-lg leading-tight font-semibold ${aktivna ? "bg-green-800 text-white" : ""}`;
const polje = "h-14 rounded-xl border border-gray-300 px-3 text-xl lg:h-11";

export function ObrazecNaloge({
  recepti,
  zacetniDatum,
  zacetniRecept,
  nazaj = "/",
}: {
  recepti: Recept[];
  zacetniDatum: string;
  zacetniRecept?: string;
  nazaj?: string;
}) {
  const B = useB();
  const router = useRouter();
  const [datum, setDatum] = useState(zacetniDatum);
  const [vrsta, setVrsta] = useState<"recept" | "prosta" | "obhod">(recepti.length ? "recept" : "prosta");
  const [receptId, setReceptId] = useState(recepti.find((r) => r.id === zacetniRecept)?.id ?? recepti[0]?.id ?? "");
  const [besedilo, setBesedilo] = useState("");
  const [iskanje, setIskanje] = useState("");
  const [narocilo, setNarocilo] = useState<Narocilo>(() => privzetoNarocilo(recepti.find((r) => r.id === receptId)));
  const [opomba, setOpomba] = useState("");
  const [napaka, setNapaka] = useState<string | null>(null);
  const [shranjujem, zacni] = useTransition();

  const recept = recepti.find((r) => r.id === receptId);
  const preracun = useMemo(() => (recept ? preracunaj(recept, narocilo) : null), [recept, narocilo]);

  // izbrani recept (npr. iz obhoda) naj bo ob odprtju viden v seznamu; strani ne premikamo
  const seznam = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const s = seznam.current;
    const izbran = s?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (s && izbran) s.scrollTop = izbran.offsetTop;
  }, []);

  const shrani = () =>
    zacni(async () => {
      setNapaka(null);
      const r = await dodajNalogo({
        datum,
        receptId: vrsta === "recept" ? receptId : null,
        besedilo: vrsta === "prosta" ? besedilo : "",
        narocilo: vrsta === "recept" ? narocilo : null,
        opomba,
        vrsta: vrsta === "obhod" ? "obhod" : undefined,
      });
      if (!r.ok) return setNapaka(r.napaka);
      router.push(nazaj);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="text-xl font-bold">{B.plan.datum}</span>
        <input
          type="date"
          value={datum}
          onChange={(e) => setDatum(e.target.value)}
          className={polje}
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xl font-bold">{B.plan.vrsta}</legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl border-2 border-gray-300 p-1">
          <button type="button" className={izbira(vrsta === "recept")} onClick={() => setVrsta("recept")}>
            {B.plan.recept}
          </button>
          <button type="button" className={izbira(vrsta === "prosta")} onClick={() => setVrsta("prosta")}>
            {B.plan.prostaNaloga}
          </button>
          <button type="button" className={izbira(vrsta === "obhod")} onClick={() => setVrsta("obhod")}>
            {B.zaloga.obhod}
          </button>
        </div>
      </fieldset>

      {vrsta === "recept" ? (
        <>
          <IskalnoPolje vrednost={iskanje} naSpremembo={setIskanje} besedilo={B.plan.isciRecept} />
          <div ref={seznam} className="relative max-h-72 shrink-0 overflow-y-auto rounded-xl border-2 border-gray-300">
            {isci(recepti, iskanje, (r) => `${r.stevilka ?? ""} ${r.ime} ${r.kategorija ?? ""}`).map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={r.id === receptId}
                className={`block min-h-14 w-full border-t border-gray-300 px-3 py-2 text-left text-lg leading-tight font-semibold first:border-t-0 ${r.id === receptId ? "bg-green-800 text-white" : ""}`}
                onClick={() => {
                  setReceptId(r.id);
                  if (r.id !== receptId) setNarocilo(privzetoNarocilo(r));
                }}
              >
                {r.stevilka !== null && `${r.stevilka}. `}
                {r.ime}
              </button>
            ))}
          </div>
          {recept && preracun && (
            <IzbiraKolicine recept={recept} narocilo={narocilo} onChange={setNarocilo} preracun={preracun} />
          )}
        </>
      ) : vrsta === "obhod" ? null : (
        <label className="flex flex-col gap-2">
          <span className="text-xl font-bold">{B.plan.besediloNapis}</span>
          <input
            value={besedilo}
            onChange={(e) => setBesedilo(e.target.value)}
            placeholder={B.plan.besedilo}
            className={polje}
          />
        </label>
      )}

      <label className="flex flex-col gap-2">
        <span className="text-xl font-bold">{B.plan.opombaNapis}</span>
        <input
          value={opomba}
          onChange={(e) => setOpomba(e.target.value)}
          placeholder={B.plan.opomba}
          className={polje}
        />
      </label>

      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      <SpodnjaVrstica>
        <button
          type="button"
          onClick={shrani}
          disabled={shranjujem}
          className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-green-800 text-2xl font-bold text-white active:bg-green-900 disabled:opacity-40"
        >
          <Plus size={28} /> {B.plan.shrani}
        </button>
      </SpodnjaVrstica>
    </div>
  );
}
