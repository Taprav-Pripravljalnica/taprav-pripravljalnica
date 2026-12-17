"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useB } from "@/components/jezik";
import type { Recept } from "@/lib/podatki/tipi";
import { preracunaj, privzetoNarocilo, type Narocilo } from "@/lib/preracun";
import { IzbiraKolicine } from "@/components/izbira-kolicine";
import { dodajNalogo } from "../../plan-akcije";

// Iskanje brez razlike med velikimi/malimi črkami in šumniki.
const brezSumnikov = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const izbira = (aktivna: boolean) =>
  `min-h-14 rounded-xl px-4 text-lg font-semibold text-left ${aktivna ? "bg-green-800 text-white" : "bg-gray-200"}`;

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
          className="h-10 rounded-xl border border-gray-300 px-3 text-xl"
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xl font-bold">{B.plan.vrsta}</legend>
        <div className="grid grid-cols-3 gap-2">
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
          <input
            type="search"
            value={iskanje}
            onChange={(e) => setIskanje(e.target.value)}
            placeholder={B.plan.isciRecept}
            aria-label={B.plan.isciRecept}
            className="h-10 rounded-xl border border-gray-300 px-3 text-xl"
          />
          <div className="flex flex-col gap-2">
            {recepti
              .filter((r) => brezSumnikov(`${r.stevilka ?? ""} ${r.ime}`).includes(brezSumnikov(iskanje.trim())))
              .map((r) => (
              <button
                key={r.id}
                type="button"
                className={izbira(r.id === receptId)}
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
        <input
          value={besedilo}
          onChange={(e) => setBesedilo(e.target.value)}
          placeholder={B.plan.besedilo}
          aria-label={B.plan.besedilo}
          className="h-10 rounded-xl border border-gray-300 px-3 text-xl"
        />
      )}

      <input
        value={opomba}
        onChange={(e) => setOpomba(e.target.value)}
        placeholder={B.plan.opomba}
        aria-label={B.plan.opomba}
        className="h-10 rounded-xl border border-gray-300 px-3 text-xl"
      />

      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      <button
        type="button"
        onClick={shrani}
        disabled={shranjujem}
        className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] z-10 flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-green-800 text-2xl lg:bottom-4 font-bold text-white active:bg-green-900 disabled:opacity-40"
      >
        <Plus size={28} /> {B.plan.shrani}
      </button>
    </div>
  );
}
