"use client";

import { useState, useTransition } from "react";
import { B } from "@/lib/besedila";
import type { RazlogOdpisa } from "@/lib/podatki/tipi";
import { odpisMedReceptom } from "../akcije";
import type { Skupno } from "./izvedba-zaslon";
import { Dialog } from "./deli";

const RAZLOGI: RazlogOdpisa[] = ["pokvarjeno", "pretecen_rok", "napaka", "test", "degustacija", "drugo"];

/** Hiter vnos odpisa med receptom (poveže se z izvedbo). */
export function OdpisDialog({ s, zapri }: { s: Skupno; zapri: () => void }) {
  const moznosti = [s.recept.ime, ...s.recept.sestavine.map((x) => x.ime)];
  const [kaj, setKaj] = useState(s.recept.ime);
  const [kolicina, setKolicina] = useState("");
  const [enota, setEnota] = useState<"g" | "kos">("g");
  const [razlog, setRazlog] = useState<RazlogOdpisa | null>(null);
  const [opomba, setOpomba] = useState("");
  const [napaka, setNapaka] = useState<string | null>(null);
  const [shranjujem, zacni] = useTransition();

  const shrani = () =>
    zacni(async () => {
      setNapaka(null);
      try {
        const r = await odpisMedReceptom(s.izvedba.id, {
          izdelekAliSurovina: kaj,
          kolicina: Number(kolicina.replace(",", ".")),
          enota,
          razlog: razlog ?? "",
          opomba,
        });
        if (!r.ok) return setNapaka(r.napaka);
        s.dodanOdpis(r.vrednost);
        zapri();
      } catch {
        setNapaka("Ni povezave. Poskusi znova, ko bo povezava nazaj.");
      }
    });

  const izbira = (aktivna: boolean) =>
    `min-h-14 rounded-xl px-4 text-lg font-semibold ${aktivna ? "bg-green-800 text-white" : "bg-gray-200"}`;

  return (
    <Dialog naslov={B.odpis.naslov} zapri={zapri}>
      <p className="rounded-xl bg-amber-100 p-3 text-lg font-semibold text-amber-950">{B.odpis.pravilo}</p>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xl font-bold">{B.odpis.kaj}</legend>
        <div className="flex flex-wrap gap-2">
          {moznosti.map((m) => (
            <button key={m} type="button" onClick={() => setKaj(m)} className={izbira(kaj === m)}>
              {m}
            </button>
          ))}
        </div>
        <input
          value={kaj}
          onChange={(e) => setKaj(e.target.value)}
          aria-label={B.odpis.kaj}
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
          {RAZLOGI.map((r) => (
            <button key={r} type="button" onClick={() => setRazlog(r)} className={izbira(razlog === r)}>
              {B.odpis.razlogi[r]}
            </button>
          ))}
        </div>
      </fieldset>

      <input
        value={opomba}
        onChange={(e) => setOpomba(e.target.value)}
        placeholder={B.odpis.opomba}
        aria-label={B.odpis.opomba}
        className="h-14 rounded-xl border-2 border-gray-400 px-3 text-xl"
      />

      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      <button
        type="button"
        onClick={shrani}
        disabled={shranjujem}
        className="min-h-16 rounded-2xl bg-green-800 text-2xl font-bold text-white active:bg-green-900 disabled:opacity-40"
      >
        {B.odpis.shrani}
      </button>
    </Dialog>
  );
}
