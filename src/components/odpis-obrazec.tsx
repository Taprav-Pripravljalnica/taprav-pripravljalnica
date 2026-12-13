"use client";

import { useState, useTransition } from "react";
import { useB } from "@/components/jezik";
import type { VnosOdpisa } from "@/lib/izvedbe-streznik";
import type { MoznostiOdpisa, Odpis, RazlogOdpisa } from "@/lib/podatki/tipi";

export const RAZLOGI_ODPISA: RazlogOdpisa[] = ["pokvarjeno", "pretecen_rok", "napaka", "test", "degustacija", "drugo"];

type Rezultat = { ok: true; vrednost: Odpis } | { ok: false; napaka: string };

/** Obrazec za odpis – med receptom in v zavihku Odpisi. */
export function OdpisObrazec({
  moznosti,
  vReceptu = [],
  shrani,
  poShranjevanju,
  preklici,
}: {
  moznosti: MoznostiOdpisa;
  vReceptu?: string[]; // id-ji surovin in recepta te izvedbe: na vrhu seznama
  shrani: (v: VnosOdpisa) => Promise<Rezultat>;
  poShranjevanju: (o: Odpis) => void;
  preklici?: () => void; // v oknu: gumb »Prekliči« levo od »Shrani«
}) {
  const B = useB();
  const [izbran, setIzbran] = useState<{ vrsta: VnosOdpisa["vrsta"]; id: string | null } | null>(null);
  const [iskanje, setIskanje] = useState("");
  const [drugo, setDrugo] = useState("");
  const [kolicina, setKolicina] = useState("");
  const [enota, setEnota] = useState<"g" | "kos">("g");
  const [razlog, setRazlog] = useState<RazlogOdpisa | null>(null);
  const [opomba, setOpomba] = useState("");
  const [napaka, setNapaka] = useState<string | null>(null);
  const [shranjujem, zacni] = useTransition();

  const surovina = izbran?.vrsta === "surovina" ? moznosti.surovine.find((s) => s.id === izbran.id) : undefined;
  const velja = surovina?.enota ?? enota;

  // iskanje brez šumnikov, da »cesen« najde »Česen«
  const enostavno = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("sl");
  const najdi = <T extends { id: string; ime: string }>(seznam: T[]) =>
    seznam
      .filter((x) => enostavno(x.ime).includes(enostavno(iskanje.trim())))
      .sort((a, b) => Number(vReceptu.includes(b.id)) - Number(vReceptu.includes(a.id)) || a.ime.localeCompare(b.ime, B.locale));

  const oddaj = () =>
    zacni(async () => {
      setNapaka(null);
      if (!izbran) return setNapaka(B.odpis.izberi);
      // »1.000« bi se prebralo kot 1
      if (/^\s*[1-9]\d{0,2}(\.\d{3})+\s*$/.test(kolicina)) return setNapaka(B.odpis.brezPike);
      try {
        const r = await shrani({
          ...izbran,
          ime: drugo,
          kolicina: Number(kolicina.replace(",", ".")),
          enota: velja,
          razlog: razlog ?? "",
          opomba,
        });
        if (!r.ok) return setNapaka(r.napaka);
        setIzbran(null);
        setIskanje("");
        setDrugo("");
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
        <input
          type="search"
          value={iskanje}
          onChange={(e) => setIskanje(e.target.value)}
          aria-label={B.odpis.isci}
          placeholder={B.odpis.isci}
          className="min-h-14 rounded-xl border border-gray-300 px-3 text-xl"
        />
        <div className="flex max-h-72 flex-col gap-2 overflow-y-auto">
          {(
            [
              ["surovina", B.odpis.surovine, najdi(moznosti.surovine)],
              ["izdelek", B.odpis.izdelki, najdi(moznosti.izdelki)],
            ] as const
          ).map(([vrsta, naslov, seznam]) => (
            <div key={vrsta} className="flex flex-col gap-2">
              <h3 className="text-lg font-semibold text-gray-600">{naslov}</h3>
              {seznam.length === 0 ? (
                <p className="text-lg text-gray-600">{B.odpis.niZadetkov}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {seznam.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={izbran?.id === m.id}
                      onClick={() => setIzbran({ vrsta, id: m.id })}
                      className={izbira(izbran?.id === m.id)}
                    >
                      {m.ime}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={izbran?.vrsta === "drugo"}
          onClick={() => setIzbran({ vrsta: "drugo", id: null })}
          className={izbira(izbran?.vrsta === "drugo")}
        >
          {B.odpis.niNaSeznamu}
        </button>
        {izbran?.vrsta === "drugo" && (
          <>
            <p className="rounded-xl bg-amber-100 p-3 text-lg font-semibold text-amber-950">{B.odpis.drugoOpozorilo}</p>
            <input
              value={drugo}
              onChange={(e) => setDrugo(e.target.value)}
              aria-label={B.odpis.kaj}
              placeholder={B.odpis.kaj}
              className="min-h-14 rounded-xl border border-gray-300 px-3 text-xl"
            />
          </>
        )}
        {izbran?.vrsta === "izdelek" && (
          <p className="rounded-xl bg-amber-100 p-3 text-lg font-semibold text-amber-950">{B.odpis.izdelekOpozorilo}</p>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xl font-bold">{B.odpis.kolicina}</legend>
        <div className="flex gap-2">
          <input
            inputMode="decimal"
            value={kolicina}
            onChange={(e) => setKolicina(e.target.value)}
            aria-label={B.odpis.kolicina}
            className="h-10 w-36 rounded-xl border border-gray-300 px-3 text-center text-2xl font-bold"
          />
          {(surovina ? [surovina.enota] : (["g", "kos"] as const)).map((e) => (
            <button key={e} type="button" onClick={() => setEnota(e)} className={izbira(velja === e)}>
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
        className="h-10 rounded-xl border border-gray-300 px-3 text-xl"
      />

      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      <div className="flex justify-end gap-2">
        {preklici && (
          <button type="button" onClick={preklici} className="min-h-14 rounded-xl bg-gray-200 px-4 text-lg font-semibold">
            {B.splosno.preklici}
          </button>
        )}
        <button
          type="button"
          onClick={oddaj}
          disabled={shranjujem}
          className="min-h-14 flex-1 rounded-xl bg-green-800 px-8 text-xl font-bold text-white active:bg-green-900 disabled:opacity-40 md:flex-none"
        >
          {B.odpis.shrani}
        </button>
      </div>
    </div>
  );
}
