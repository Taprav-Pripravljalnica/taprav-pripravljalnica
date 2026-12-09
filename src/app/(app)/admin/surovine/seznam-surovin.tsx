"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import { useB } from "@/components/jezik";
import type { Surovina } from "@/lib/podatki/tipi";
import {
  aktivnostSurovineAkcija,
  dodajSurovinoAkcija,
  posodobiSurovinoAkcija,
  type Rezultat,
} from "../../recepti/akcije";

type Osnutek = { ime: string; enota: "g" | "kos"; kategorija: string; alergeni: string; opomba: string; en: string; hi: string };
const prazen: Osnutek = { ime: "", enota: "g", kategorija: "", alergeni: "", opomba: "", en: "", hi: "" };
const vOsnutek = (s: Surovina): Osnutek => ({
  ime: s.ime,
  enota: s.enota,
  kategorija: s.kategorija ?? "",
  alergeni: s.alergeni.join(", "),
  opomba: s.opomba ?? "",
  en: s.prevodi.en ?? "",
  hi: s.prevodi.hi ?? "",
});
const vPodatke = ({ en, hi, ...o }: Osnutek) => ({ ...o, alergeni: o.alergeni.split(","), prevodi: { en, hi } });

const polje = "h-14 min-w-0 rounded-xl border-2 border-gray-400 px-3 text-lg";
const gumb = "flex min-h-14 items-center justify-center gap-2 rounded-xl px-4 text-lg font-bold";

/** Šifrant surovin: na telefonu kartice, na računalniku tabela. */
export function SeznamSurovin({ surovine }: { surovine: Surovina[] }) {
  const B = useB();
  const router = useRouter();
  const [iskanje, setIskanje] = useState("");
  const [arhiv, setArhiv] = useState(false);
  const [urejam, setUrejam] = useState<string | null>(null); // id ali "nova"
  const [osnutek, setOsnutek] = useState<Osnutek>(prazen);
  const [napake, setNapake] = useState<string[]>([]);
  const [poteka, zacni] = useTransition();

  const filter = iskanje.trim().toLocaleLowerCase("sl");
  const prikaz = surovine.filter(
    (s) =>
      (arhiv || s.aktivna) &&
      (!filter || s.ime.toLocaleLowerCase("sl").includes(filter) || (s.kategorija ?? "").toLocaleLowerCase("sl").includes(filter)),
  );

  const izvedi = (fn: () => Promise<Rezultat<Surovina>>) =>
    zacni(async () => {
      const r = await fn();
      if (!r.ok) return setNapake(r.napake);
      setNapake([]);
      setUrejam(null);
      router.refresh();
    });

  const obrazec = (id: string | null) => (
    <div className="flex flex-col gap-3 rounded-xl border-2 border-green-900 bg-green-50 p-4">
      <div className="grid gap-3 md:grid-cols-[2fr_1fr_2fr]">
        <input
          autoFocus
          value={osnutek.ime}
          onChange={(e) => setOsnutek({ ...osnutek, ime: e.target.value })}
          placeholder={B.surovine.ime}
          aria-label={B.surovine.ime}
          className={polje}
        />
        <select
          value={osnutek.enota}
          onChange={(e) => setOsnutek({ ...osnutek, enota: e.target.value as "g" | "kos" })}
          aria-label={B.surovine.enota}
          className={polje}
        >
          <option value="g">g</option>
          <option value="kos">kos</option>
        </select>
        <input
          value={osnutek.kategorija}
          onChange={(e) => setOsnutek({ ...osnutek, kategorija: e.target.value })}
          placeholder={B.surovine.kategorija}
          aria-label={B.surovine.kategorija}
          className={polje}
        />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <input
          value={osnutek.en}
          onChange={(e) => setOsnutek({ ...osnutek, en: e.target.value })}
          placeholder={B.prevodi.imeV("EN")}
          aria-label={B.prevodi.imeV("EN")}
          className={polje}
        />
        <input
          value={osnutek.hi}
          onChange={(e) => setOsnutek({ ...osnutek, hi: e.target.value })}
          placeholder={B.prevodi.imeV("HI")}
          aria-label={B.prevodi.imeV("HI")}
          className={polje}
        />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <input
          value={osnutek.alergeni}
          onChange={(e) => setOsnutek({ ...osnutek, alergeni: e.target.value })}
          placeholder={B.surovine.alergeni}
          aria-label={B.surovine.alergeni}
          className={polje}
        />
        <input
          value={osnutek.opomba}
          onChange={(e) => setOsnutek({ ...osnutek, opomba: e.target.value })}
          placeholder={B.surovine.opomba}
          aria-label={B.surovine.opomba}
          className={polje}
        />
      </div>
      {napake.length > 0 && (
        <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napake.join(" ")}</p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={poteka}
          onClick={() =>
            izvedi(() => (id ? posodobiSurovinoAkcija(id, vPodatke(osnutek)) : dodajSurovinoAkcija(vPodatke(osnutek))))
          }
          className={`${gumb} flex-1 bg-green-800 text-white disabled:opacity-40`}
        >
          {B.surovine.shrani}
        </button>
        <button type="button" onClick={() => setUrejam(null)} className={`${gumb} bg-gray-200`}>
          {B.surovine.preklici}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {urejam === "nova" ? (
        obrazec(null)
      ) : (
        <button
          type="button"
          onClick={() => {
            setOsnutek(prazen);
            setNapake([]);
            setUrejam("nova");
          }}
          className={`${gumb} self-start bg-green-800 text-white`}
        >
          <Plus size={24} /> {B.surovine.nova}
        </button>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={iskanje}
          onChange={(e) => setIskanje(e.target.value)}
          placeholder={B.surovine.iskanje}
          aria-label={B.surovine.iskanje}
          className={`${polje} flex-1`}
        />
        <label className="flex min-h-14 items-center gap-2 text-lg">
          <input type="checkbox" checked={arhiv} onChange={(e) => setArhiv(e.target.checked)} className="h-7 w-7" />
          {B.surovine.prikaziArhiv}
        </label>
      </div>

      {prikaz.length === 0 && <p className="text-xl text-gray-600">{B.surovine.ni}</p>}

      {/* Na računalniku tabela, na telefonu kartice */}
      <table className="hidden w-full text-lg md:table">
        <thead>
          <tr className="border-b-2 border-gray-300 text-left text-gray-600">
            <th className="py-2">{B.surovine.ime}</th>
            <th className="py-2">{B.surovine.enota}</th>
            <th className="py-2">{B.surovine.kategorija}</th>
            <th className="py-2">Alergeni</th>
            <th className="py-2" />
          </tr>
        </thead>
        <tbody>
          {prikaz.map((s) =>
            urejam === s.id ? (
              <tr key={s.id}>
                <td colSpan={5} className="py-2">
                  {obrazec(s.id)}
                </td>
              </tr>
            ) : (
              <tr key={s.id} className={`border-b border-gray-200 ${s.aktivna ? "" : "text-gray-400"}`}>
                <td className="py-2 font-semibold">
                  {s.ime} {!s.aktivna && <span className="text-sm">({B.surovine.vArhivu})</span>}
                  {(s.prevodi.en || s.prevodi.hi) && (
                    <span className="block text-sm font-normal text-gray-600">
                      {[s.prevodi.en, s.prevodi.hi].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </td>
                <td className="py-2">{s.enota}</td>
                <td className="py-2">{s.kategorija}</td>
                <td className="py-2">{s.alergeni.join(", ")}</td>
                <td className="py-2">
                  {gumbi(s)}
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>

      <ul className="flex flex-col gap-3 md:hidden">
        {prikaz.map((s) => (
          <li key={s.id}>
            {urejam === s.id ? (
              obrazec(s.id)
            ) : (
              <div className={`flex flex-col gap-2 rounded-xl border border-gray-300 p-4 ${s.aktivna ? "" : "opacity-60"}`}>
                <span className="text-xl font-bold">
                  {s.ime} {!s.aktivna && <span className="text-base font-normal">({B.surovine.vArhivu})</span>}
                </span>
                <span className="text-gray-700">
                  {[s.enota, s.kategorija, s.alergeni.join(", ")].filter(Boolean).join(" · ")}
                </span>
                {gumbi(s)}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );

  function gumbi(s: Surovina) {
    return (
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setOsnutek(vOsnutek(s));
            setNapake([]);
            setUrejam(s.id);
          }}
          className={`${gumb} bg-gray-200`}
        >
          <Pencil size={20} /> {B.surovine.uredi}
        </button>
        <button
          type="button"
          disabled={poteka}
          onClick={() => izvedi(() => aktivnostSurovineAkcija(s.id, !s.aktivna))}
          className={`${gumb} bg-gray-200 disabled:opacity-40`}
        >
          {s.aktivna ? <Archive size={20} /> : <RotateCcw size={20} />}
          {s.aktivna ? B.surovine.arhiviraj : B.surovine.obnovi}
        </button>
      </div>
    );
  }
}
