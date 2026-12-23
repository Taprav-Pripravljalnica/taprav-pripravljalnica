"use client";

import { useState, useTransition } from "react";
import { useB } from "@/components/jezik";
import { brezRusenja } from "@/lib/omrezje";
import { isci } from "@/lib/iskanje";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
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

  const najdi = <T extends { id: string; ime: string }>(seznam: T[]) =>
    // enako dobri zadetki ostanejo v vrstnem redu: najprej iz recepta, nato po abecedi
    isci(
      [...seznam].sort((a, b) => Number(vReceptu.includes(b.id)) - Number(vReceptu.includes(a.id)) || a.ime.localeCompare(b.ime, B.locale)),
      iskanje,
      (x) => x.ime,
    );

  const oddaj = () =>
    zacni(async () => {
      setNapaka(null);
      if (!izbran) return setNapaka(B.odpis.izberi);
      // »1.000« bi se prebralo kot 1
      if (/^\s*[1-9]\d{0,2}(\.\d{3})+\s*$/.test(kolicina)) return setNapaka(B.odpis.brezPike);
      const r = await brezRusenja(() =>
        shrani({
          ...izbran,
          ime: drugo,
          kolicina: Number(kolicina.replace(",", ".")),
          enota: velja,
          razlog: razlog ?? "",
          opomba,
        }),
      );
      if (!r) return setNapaka(B.splosno.brezPovezave);
      if (!r.ok) return setNapaka(r.napaka);
      setIzbran(null);
      setIskanje("");
      setDrugo("");
      setKolicina("");
      setRazlog(null);
      setOpomba("");
      poShranjevanju(r.vrednost);
    });

  const izbira = (aktivna: boolean) =>
    `min-h-14 rounded-xl px-4 text-lg ${aktivna ? "bg-green-800 font-bold text-white" : "bg-gray-200"}`;

  return (
    <div className="flex flex-col gap-5">
      <p className="rounded-xl bg-amber-100 p-3 text-lg font-semibold text-amber-950">{B.odpis.pravilo}</p>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xl font-bold">{B.odpis.kaj}</legend>
        {izbran && izbran.vrsta !== "drugo" ? (
          // izbrano: seznam se umakne, ostane samo ime
          <div className="flex items-center justify-between gap-3 rounded-xl bg-green-100 py-2 pr-2 pl-4">
            <b className="min-w-0 text-xl break-words">{[...moznosti.surovine, ...moznosti.izdelki].find((x) => x.id === izbran.id)?.ime}</b>
            <button type="button" onClick={() => setIzbran(null)} className="min-h-14 shrink-0 rounded-xl bg-gray-200 px-4 text-lg">
              {B.odpis.zamenjaj}
            </button>
          </div>
        ) : (
          <>
            <IskalnoPolje vrednost={iskanje} naSpremembo={setIskanje} besedilo={B.odpis.isci} />
            <div className="max-h-80 overflow-y-auto border-y border-gray-300">
              {(
                [
                  ["surovina", B.odpis.surovine, najdi(moznosti.surovine)],
                  ["izdelek", B.odpis.izdelki, najdi(moznosti.izdelki)],
                ] as const
              ).map(([vrsta, naslov, seznam]) => (
                <div key={vrsta}>
                  <h3 className="pt-3 pb-1 text-base text-gray-600">{naslov}</h3>
                  {seznam.length === 0 ? (
                    <p className="pb-3 text-lg text-gray-600">{B.odpis.niZadetkov}</p>
                  ) : (
                    <ul>
                      {seznam.map((m) => (
                        <li key={m.id} className="border-t border-gray-200">
                          <button
                            type="button"
                            onClick={() => setIzbran({ vrsta, id: m.id })}
                            className="min-h-14 w-full py-2 text-left text-lg break-words active:bg-green-100"
                          >
                            {m.ime}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={izbran?.vrsta === "drugo"}
              onClick={() => setIzbran(izbran ? null : { vrsta: "drugo", id: null })}
              className={izbira(izbran?.vrsta === "drugo")}
            >
              {B.odpis.niNaSeznamu}
            </button>
          </>
        )}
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
            className="h-16 w-40 min-w-0 rounded-xl border border-gray-300 px-3 text-center text-3xl font-bold"
          />
          {(surovina ? [surovina.enota] : (["g", "kos"] as const)).map((e) => (
            <button key={e} type="button" aria-pressed={velja === e} onClick={() => setEnota(e)} className={`min-w-16 ${izbira(velja === e)}`}>
              {e}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xl font-bold">{B.odpis.razlog}</legend>
        <div className="grid grid-cols-2 gap-2">
          {RAZLOGI_ODPISA.map((r) => (
            <button key={r} type="button" aria-pressed={razlog === r} onClick={() => setRazlog(r)} className={izbira(razlog === r)}>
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
        className="min-h-14 rounded-xl border border-gray-300 px-3 text-lg"
      />

      {napaka && <p role="alert" className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      <SpodnjaVrstica vOknu={!!preklici}>
        {preklici && (
          <button type="button" onClick={preklici} className="min-h-16 rounded-xl bg-gray-200 px-5 text-lg">
            {B.splosno.preklici}
          </button>
        )}
        <button
          type="button"
          onClick={oddaj}
          disabled={shranjujem}
          className="min-h-16 flex-1 rounded-xl bg-green-800 px-8 text-2xl font-bold text-white active:bg-green-900 disabled:opacity-40 md:flex-none"
        >
          {B.odpis.shrani}
        </button>
      </SpodnjaVrstica>
    </div>
  );
}
