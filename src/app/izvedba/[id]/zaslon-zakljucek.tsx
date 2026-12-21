"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { CheckCircle2 } from "lucide-react";
import { useB } from "@/components/jezik";
import { casiPoFazah, formatCas } from "@/lib/izvedba";
import { imaStopnje, pakOd, sestavi, vnosOd, type Vnos } from "@/lib/pakiranje";
import { PoljeSkatle } from "@/components/polje-skatle";
import { fmt } from "@/lib/preracun";
import { predolgCas, standardIzvedbe } from "@/lib/standard";
import { Stevec } from "@/components/stevec";
import type { Pomocnik } from "@/lib/izvedba";
import type { Skupno } from "./izvedba-zaslon";
import { GlavniGumb, Glava, SpodnjaVrstica } from "./deli";
import { Nazaj } from "./zaslon-delo";

// Zaslon 4: zaključek. Izplen, odpis, komentar in čas proti standardu.
export interface VnosZakljucka {
  kosi?: Record<string, number>;
  teza?: number;
  komentar?: string;
  pomocniki?: Pomocnik[];
  /** Odgovor pri predolgem času: ali izmerjeni čas šteje. */
  casSteje?: boolean;
}

export function ZaslonZakljucek(s: Skupno & { vnos: [VnosZakljucka, Dispatch<SetStateAction<VnosZakljucka>>] }) {
  const B = useB();
  const { recept, preracun, iz, odpisi } = s;
  const imaEmbalazo = recept.embalaza.length > 0;
  const [vnos, setVnos] = s.vnos;
  function polje<K extends keyof VnosZakljucka>(k: K, privzeto: NonNullable<VnosZakljucka[K]>) {
    const nastavi = (v: SetStateAction<NonNullable<VnosZakljucka[K]>>) =>
      setVnos((x) => ({ ...x, [k]: typeof v === "function" ? v(x[k] ?? privzeto) : v }));
    return [vnos[k] ?? privzeto, nastavi] as const;
  }
  const [kosi, setKosi] = polje("kosi", Object.fromEntries(preracun.embalaza.map((e) => [e.kljuc, e.kosi])));
  // vnos po stopnjah (škatle, vrečke, kosi) za embalažo, ki jih ima; `kosi` ostane skupno število kosov
  const [vnosiPak, setVnosiPak] = useState<Record<string, Vnos>>(() =>
    Object.fromEntries(recept.embalaza.map((e) => [e.kljuc, vnosOd(kosi[e.kljuc] ?? 0, pakOd(e))])),
  );
  const [teza, setTeza] = polje("teza", preracun.skupajG);
  const [komentar, setKomentar] = polje("komentar", "");
  const [pomocniki, setPomocniki] = polje("pomocniki", []);

  const izplenG = imaEmbalazo ? preracun.embalaza.reduce((v, e) => v + (kosi[e.kljuc] ?? 0) * e.vsebinaG, 0) : teza;
  const pct = s.izvedba.planiranoG > 0 ? (izplenG / s.izvedba.planiranoG) * 100 : 0;

  const casi = casiPoFazah(iz.stanje, iz.zdaj, recept.koraki);
  const std = standardIzvedbe(recept, s.izvedba.narocilo, s.oprema);

  const predolgo = predolgCas(casi.skupaj, std.skupaj);
  const zaDva = recept.koraki.some((k) => (k.minOseb ?? 1) > 1);
  const gumb = (izbran: boolean) =>
    `min-h-14 rounded-xl border-2 px-4 text-xl font-semibold ${izbran ? "border-green-700 bg-green-700 text-white" : "border-gray-300 bg-white"}`;

  function koncaj() {
    iz.dodaj({
      vrsta: "koncaj",
      izplenKosi: imaEmbalazo ? kosi : null,
      izplenG: imaEmbalazo ? null : teza,
      komentar,
      pomocniki,
      ...(predolgo && vnos.casSteje === false ? { casNeStej: true } : {}),
    });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Glava s={s} faza={B.izvedba.zakljucek} />
      <main className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
        {s.koraki.length > 0 && <Nazaj s={s} korak={s.koraki[s.koraki.length - 1]} />}
        <section className="flex flex-col gap-3 rounded-xl border-2 border-green-900 p-4">
          <h2 className="text-2xl font-bold">{B.izvedba.izplen}</h2>
          {imaEmbalazo ? (
            preracun.embalaza.map((e) => {
              const pak = pakOd(recept.embalaza.find((x) => x.kljuc === e.kljuc) ?? {});
              return (
                <div key={e.kljuc} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-lg font-semibold">
                    {e.ime} <span className="font-normal text-gray-600">· {B.izvedba.plan} {fmt(e.kosi)}</span>
                  </span>
                  {imaStopnje(pak) ? (
                    <>
                      <PoljeSkatle
                        pak={pak}
                        stanje={e.kosi}
                        vnos={vnosiPak[e.kljuc]}
                        onChange={(n) => {
                          setVnosiPak((x) => ({ ...x, [e.kljuc]: n }));
                          const skupaj = Number(sestavi(n, pak) || 0);
                          setKosi((x) => ({ ...x, [e.kljuc]: Number.isFinite(skupaj) ? skupaj : 0 }));
                        }}
                      />
                      <span className="w-full text-right text-lg text-gray-600">= {fmt(kosi[e.kljuc] ?? 0)}</span>
                    </>
                  ) : (
                    <Stevec
                      oznaka={e.ime}
                      vrednost={kosi[e.kljuc] ?? 0}
                      onChange={(v) => setKosi((x) => ({ ...x, [e.kljuc]: Math.floor(v) }))}
                    />
                  )}
                </div>
              );
            })
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-lg font-semibold">{B.izvedba.izplenTeza}</span>
              <Stevec oznaka={B.izvedba.izplenTeza} korak={100} vrednost={teza} onChange={setTeza} />
            </div>
          )}
          <p className="text-2xl font-bold">
            {fmt(izplenG / 1000, 2)} kg ·{" "}
            <span className={pct < 95 ? "text-red-700" : "text-green-800"}>{fmt(pct, 1)} %</span>
            <span className="ml-2 text-lg font-normal text-gray-600">
              ({B.izvedba.plan} {fmt(s.izvedba.planiranoG / 1000, 2)} kg)
            </span>
          </p>
        </section>

        {s.sodelavci.length > 0 && (
          <section className="flex flex-col gap-3 rounded-xl border border-gray-300 p-4">
            <h2 className="text-2xl font-bold">{B.izvedba.jeKdoPomagal}</h2>
            <div className="flex flex-wrap gap-2">
              {s.sodelavci.map((o) => {
                const izbran = pomocniki.some((x) => x.id === o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={izbran}
                    onClick={() =>
                      setPomocniki((x) => (izbran ? x.filter((y) => y.id !== o.id) : [...x, { ...o, min: null }]))
                    }
                    className={gumb(izbran)}
                  >
                    {o.ime}
                  </button>
                );
              })}
            </div>
            {pomocniki.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center gap-2">
                <span className="w-full text-lg font-semibold">{B.izvedba.kolikoCasa(o.ime)}</span>
                {[10, 20, 30, 60, null].map((min) => (
                  <button
                    key={min ?? "ves"}
                    type="button"
                    aria-pressed={o.min === min}
                    onClick={() => setPomocniki((x) => x.map((y) => (y.id === o.id ? { ...y, min } : y)))}
                    className={gumb(o.min === min)}
                  >
                    {min === null ? B.izvedba.vesCas : `${min} min`}
                  </button>
                ))}
              </div>
            ))}
            {zaDva && pomocniki.length === 0 && (
              <p className="rounded-lg bg-amber-100 p-2 text-lg text-amber-950">{B.izvedba.receptZaDva}</p>
            )}
          </section>
        )}

        {predolgo && (
          <section className="flex flex-col gap-3 rounded-xl border-2 border-amber-600 bg-amber-50 p-4">
            <h2 className="text-2xl font-bold">{B.izvedba.dolgCas(formatCas(casi.skupaj))}</h2>
            <div className="flex flex-wrap gap-2">
              {([true, false] as const).map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  aria-pressed={vnos.casSteje === v}
                  onClick={() => setVnos((x) => ({ ...x, casSteje: v }))}
                  className={gumb(vnos.casSteje === v)}
                >
                  {v ? B.izvedba.resTrajalo : B.izvedba.pozabilPritisniti}
                </button>
              ))}
            </div>
          </section>
        )}

        {odpisi.length > 0 && (
          <section className="rounded-xl border border-gray-300 p-4">
            <h2 className="mb-2 text-2xl font-bold">{B.izvedba.odpisiVIzvedbi}</h2>
            <ul className="divide-y divide-gray-200 text-xl">
              {odpisi.map((o) => (
                <li key={o.id} className="flex justify-between gap-3 py-2">
                  <span>
                    {o.izdelekAliSurovina}{" "}
                    <span className="text-gray-600">· {B.odpis.razlogi[o.razlog]}</span>
                  </span>
                  <b>
                    {fmt(o.kolicina, 1)} {o.enota}
                  </b>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="flex flex-col gap-2">
          <label htmlFor="komentar" className="text-2xl font-bold">
            {B.izvedba.komentar}
          </label>
          <textarea
            id="komentar"
            value={komentar}
            onChange={(e) => setKomentar(e.target.value)}
            rows={3}
            className="rounded-xl border border-gray-300 p-3 text-xl"
          />
        </section>

        {s.admin && (
        <section className="rounded-xl border border-gray-300 p-4">
          <h2 className="mb-2 text-2xl font-bold">{B.izvedba.casi}</h2>
          <table className="w-full text-xl">
            <thead>
              <tr className="text-left text-gray-600">
                <th className="py-1 font-semibold">{B.izvedba.faza}</th>
                <th className="py-1 text-right font-semibold">{B.izvedba.tvoj}</th>
                <th className="py-1 text-right font-semibold">{B.izvedba.standard}</th>
              </tr>
            </thead>
            <tbody>
              {(["priprava", "delo", "pospravljanje"] as const).map((fz) => (
                <VrsticaCasa key={fz} ime={B.recepti.faze[fz]} tvoj={casi[fz]} stdMin={std.faze[fz]} ocena={std.ocena.includes(fz)} />
              ))}
              <VrsticaCasa ime={B.izvedba.skupaj} tvoj={casi.skupaj} stdMin={std.skupaj} ocena={std.ocena.length > 0} krepko />
            </tbody>
          </table>
          {std.ocena.length > 0 && <p className="mt-2 text-lg text-amber-900">≈ {B.standard.ocena(std.manjka)}</p>}
          {casi.pavze > 0 && (
            <p className="mt-2 text-lg text-gray-600">
              {B.izvedba.pavzeSkupaj}: {formatCas(casi.pavze)}
            </p>
          )}
          {casi.cakanje > 0 && (
            <p className="mt-1 text-lg text-gray-600">
              {B.izvedba.cakanjeSkupaj}: {formatCas(casi.cakanje)}
            </p>
          )}
        </section>
        )}
      </main>

      <SpodnjaVrstica s={s}>
        <GlavniGumb onClick={koncaj} disabled={predolgo && vnos.casSteje === undefined}>
          <CheckCircle2 size={30} /> {B.izvedba.koncaj}
        </GlavniGumb>
      </SpodnjaVrstica>
    </div>
  );
}

function VrsticaCasa({ ime, tvoj, stdMin, ocena, krepko }: { ime: string; tvoj: number; stdMin: number | null; ocena: boolean; krepko?: boolean }) {
  const stdMs = (stdMin ?? 0) * 60_000;
  const cez = !ocena && stdMs > 0 && tvoj > stdMs * 1.1;
  return (
    <tr className={`border-t border-gray-200 ${krepko ? "font-bold" : ""}`}>
      <td className="py-2">{ime}</td>
      <td className={`py-2 text-right font-mono tabular-nums ${cez ? "text-red-700" : "text-green-800"}`}>
        {formatCas(tvoj)}
      </td>
      <td className="py-2 text-right font-mono tabular-nums">{stdMs > 0 ? `${ocena ? "≈ " : ""}${formatCas(stdMs)}` : "–"}</td>
    </tr>
  );
}
