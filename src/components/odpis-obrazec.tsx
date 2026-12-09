"use client";

import { useState, useTransition } from "react";
import { useB } from "@/components/jezik";
import type { Odpis, RazlogOdpisa } from "@/lib/podatki/tipi";

export const RAZLOGI_ODPISA: RazlogOdpisa[] = ["pokvarjeno", "pretecen_rok", "napaka", "test", "degustacija", "drugo"];

export interface VnosOdpisa {
  izdelekAliSurovina: string;
  kolicina: number;
  enota: "g" | "kos";
  razlog: string;
  opomba: string;
}

type Rezultat = { ok: true; vrednost: Odpis } | { ok: false; napaka: string };

/** Obrazec za odpis – med receptom in v zavihku Odpisi. */
export function OdpisObrazec({
  moznosti,
  privzeto = "",
  shrani,
  poShranjevanju,
}: {
  moznosti: string[];
  privzeto?: string;
  shrani: (v: VnosOdpisa) => Promise<Rezultat>;
  poShranjevanju: (o: Odpis) => void;
}) {
  const B = useB();
  const [kaj, setKaj] = useState(privzeto);
  const [kolicina, setKolicina] = useState("");
  const [enota, setEnota] = useState<"g" | "kos">("g");
  const [razlog, setRazlog] = useState<RazlogOdpisa | null>(null);
  const [opomba, setOpomba] = useState("");
  const [napaka, setNapaka] = useState<string | null>(null);
  const [shranjujem, zacni] = useTransition();

  const oddaj = () =>
    zacni(async () => {
      setNapaka(null);
      try {
        const r = await shrani({
          izdelekAliSurovina: kaj,
          kolicina: Number(kolicina.replace(",", ".")),
          enota,
          razlog: razlog ?? "",
          opomba,
        });
        if (!r.ok) return setNapaka(r.napaka);
        setKolicina("");
        setRazlog(null);
        setOpomba("");
        poShranjevanju(r.vrednost);
      } catch {
        setNapaka("Ni povezave. Poskusi znova, ko bo povezava nazaj.");
      }
    });

  const izbira = (aktivna: boolean) =>
    `min-h-14 rounded-xl px-4 text-lg font-semibold ${aktivna ? "bg-green-800 text-white" : "bg-gray-200"}`;

  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-xl bg-amber-100 p-3 text-lg font-semibold text-amber-950">{B.odpis.pravilo}</p>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xl font-bold">{B.odpis.kaj}</legend>
        {moznosti.length > 0 && (
          <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto">
            {moznosti.map((m) => (
              <button key={m} type="button" onClick={() => setKaj(m)} className={izbira(kaj === m)}>
                {m}
              </button>
            ))}
          </div>
        )}
        <input
          value={kaj}
          onChange={(e) => setKaj(e.target.value)}
          aria-label={B.odpis.kaj}
          placeholder={B.odpis.kaj}
          className="h-14 rounded-xl border-2 border-gray-400 px-3 text-xl"
        />
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xl font-bold">{B.odpis.kolicina}</legend>
        <div className="flex gap-2">
          <input
            inputMode="decimal"
            value={kolicina}
            onChange={(e) => setKolicina(e.target.value)}
            aria-label={B.odpis.kolicina}
            className="h-14 w-36 rounded-xl border-2 border-gray-400 px-3 text-center text-2xl font-bold"
          />
          {(["g", "kos"] as const).map((e) => (
            <button key={e} type="button" onClick={() => setEnota(e)} className={izbira(enota === e)}>
              {e}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xl font-bold">{B.odpis.razlog}</legend>
        <div className="grid grid-cols-2 gap-2">
          {RAZLOGI_ODPISA.map((r) => (
            <button key={r} type="button" onClick={() => setRazlog(r)} className={izbira(razlog === r)}>
              {B.odpis.razlogi[r]}
            </button>
          ))}
        </div>
      </fieldset>

      <input
        value={opomba}
        onChange={(e) => setOpomba(e.target.value)}
        placeholder={razlog === "drugo" ? `${B.odpis.opomba} *` : B.odpis.opomba}
        aria-label={B.odpis.opomba}
        className="h-14 rounded-xl border-2 border-gray-400 px-3 text-xl"
      />

      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      <button
        type="button"
        onClick={oddaj}
        disabled={shranjujem}
        className="min-h-16 rounded-2xl bg-green-800 text-2xl font-bold text-white active:bg-green-900 disabled:opacity-40"
      >
        {B.odpis.shrani}
      </button>
    </div>
  );
}
