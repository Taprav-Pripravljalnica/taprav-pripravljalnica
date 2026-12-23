"use client";

import type { Dispatch, SetStateAction } from "react";
import { CheckCircle2 } from "lucide-react";
import { useB } from "@/components/jezik";
import { casiPoFazah, formatCas } from "@/lib/izvedba";
import { fmt } from "@/lib/preracun";
import { predolgCas, standardIzvedbe } from "@/lib/standard";
import { VnosIzplena } from "@/components/vnos-izplena";
import { izplenIzVnosa, type IzplenVnos } from "@/lib/izplen";
import type { Pomocnik } from "@/lib/izvedba";
import type { Skupno } from "./izvedba-zaslon";
import { GlavniGumb, Glava, SpodnjaVrstica } from "./deli";
import { Nazaj } from "./zaslon-delo";

// Zaslon 4: zaključek. Izplen, odpis, komentar in čas proti standardu.
export interface VnosZakljucka {
  /** Vpisan izplen kot besedilo polj (prazno = še ni vpisan). */
  izplen?: IzplenVnos;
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
  const [izplenVnos, setIzplenVnos] = polje("izplen", {});
  const izplen = izplenIzVnosa(preracun.embalaza, izplenVnos);
  const [komentar, setKomentar] = polje("komentar", "");
  const [pomocniki, setPomocniki] = polje("pomocniki", []);

  const casi = casiPoFazah(iz.stanje, iz.zdaj, recept.koraki);
  const std = standardIzvedbe(recept, s.izvedba.narocilo, s.oprema);

  const predolgo = predolgCas(casi.skupaj, std.skupaj);
  const zaDva = recept.koraki.some((k) => (k.minOseb ?? 1) > 1);
  const gumb = (izbran: boolean) =>
    `min-h-14 rounded-xl border-2 px-4 text-lg font-semibold ${izbran ? "border-green-700 bg-green-700 text-white" : "border-gray-300 bg-white"}`;

  function koncaj() {
    if (!izplen) return;
    iz.dodaj({
      vrsta: "koncaj",
      izplenKosi: imaEmbalazo ? izplen.kosi : null,
      izplenG: imaEmbalazo ? null : izplen.teza,
      komentar,
      pomocniki,
      ...(predolgo && vnos.casSteje === false ? { casNeStej: true } : {}),
    });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Glava s={s} faza={B.izvedba.zakljucek} />
      <main className="flex flex-1 flex-col gap-6 overflow-y-auto py-4 pr-7 pl-5 md:px-10 lg:*:max-w-3xl">
        <VnosIzplena
          recept={recept}
          preracun={preracun}
          planiranoG={s.izvedba.planiranoG}
          vnos={izplenVnos}
          setVnos={setIzplenVnos}
        />

        {s.sodelavci.length > 0 && (
          <section className="flex flex-col gap-3 border-t border-gray-300 pt-4">
            <h2 className="text-xl font-bold">{B.izvedba.jeKdoPomagal}</h2>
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
            <h2 className="text-xl font-bold">{B.izvedba.dolgCas(formatCas(casi.skupaj))}</h2>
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
          <section className="border-t border-gray-300 pt-4">
            <h2 className="mb-2 text-xl font-bold">{B.izvedba.odpisiVIzvedbi}</h2>
            <ul className="divide-y divide-gray-200 text-lg">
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

        <section className="flex flex-col gap-2 border-t border-gray-300 pt-4">
          <label htmlFor="komentar" className="text-xl font-bold">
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
        <section className="border-t border-gray-300 pt-4">
          <h2 className="mb-2 text-xl font-bold">{B.izvedba.casi}</h2>
          <table className="w-full text-lg">
            <thead>
              <tr className="text-left text-gray-600">
                <th className="py-1 font-semibold">{B.izvedba.faza}</th>
                <th className="py-1 text-right font-semibold">{B.izvedba.tvoj}</th>
                <th className="py-1 text-right font-semibold">{B.izvedba.standard}</th>
              </tr>
            </thead>
            <tbody>
              {(["priprava", "delo"] as const).map((fz) => (
                <VrsticaCasa key={fz} ime={B.recepti.faze[fz]} tvoj={casi[fz]} stdMin={std.faze[fz]} ocena={std.ocena.includes(fz)} />
              ))}
              <VrsticaCasa ime={B.izvedba.skupaj} tvoj={casi.priprava + casi.delo} stdMin={std.skupaj} ocena={std.ocena.length > 0} krepko />
              {/* čiščenje je pavšal: izmerjeni čas se samo pokaže, brez primerjave */}
              {casi.pospravljanje > 0 && <VrsticaCasa ime={B.recepti.faze.pospravljanje} tvoj={casi.pospravljanje} stdMin={null} ocena={false} />}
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
        {s.koraki.length > 0 && (
          <div className="flex">
            <Nazaj s={s} korak={s.koraki[s.koraki.length - 1]} />
          </div>
        )}
      </main>

      <SpodnjaVrstica s={s}>
        <GlavniGumb onClick={koncaj} disabled={!izplen || (predolgo && vnos.casSteje === undefined)}>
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
