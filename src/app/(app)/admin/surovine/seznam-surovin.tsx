"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import { useB } from "@/components/jezik";
import { IskalnoPolje } from "@/components/iskalno-polje";
import { isci } from "@/lib/iskanje";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { VRSTE_SUROVINE, type CenaSurovine, type Surovina, type VrstaSurovine } from "@/lib/podatki/tipi";
import { danes } from "@/lib/datum";
import { dodajCenoAkcija } from "./akcije";
import {
  aktivnostSurovineAkcija,
  dodajSurovinoAkcija,
  posodobiSurovinoAkcija,
  type Rezultat,
} from "../../recepti/akcije";

type Osnutek = { ime: string; enota: "g" | "kos"; vrsta: VrstaSurovine; kategorija: string; alergeni: string; opomba: string; en: string; pakiranje: string };
const prazen: Osnutek = { ime: "", enota: "g", vrsta: "surovina", kategorija: "", alergeni: "", opomba: "", en: "", pakiranje: "" };
const vOsnutek = (s: Surovina): Osnutek => ({
  ime: s.ime,
  enota: s.enota,
  vrsta: s.vrsta,
  kategorija: s.kategorija ?? "",
  alergeni: s.alergeni.join(", "),
  opomba: s.opomba ?? "",
  en: s.prevodi.en ?? "",
  // g se vpisuje v kg (kot cena), kosi v kosih
  pakiranje: s.pakiranje === null ? "" : String(s.enota === "g" ? s.pakiranje / 1000 : s.pakiranje).replace(".", ","),
});
const vPodatke = ({ en, pakiranje, ...o }: Osnutek) => {
  const n = Number(pakiranje.trim().replace(",", "."));
  return {
    ...o,
    alergeni: o.alergeni.split(","),
    prevodi: { en },
    // prazno = brez pakiranja; neveljavno besedilo gre na strežnik kot NaN in ga ta zavrne
    pakiranje: pakiranje.trim() === "" ? null : Number.isFinite(n) ? Math.round(n * (o.enota === "g" ? 1000 : 1) * 1000) / 1000 : NaN,
  };
};

const polje = "h-10 min-w-0 rounded-xl border border-gray-300 px-3 text-lg";
const gumb = "flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-lg font-bold";

/** Šifrant surovin: na telefonu kartice, na računalniku tabela. */
/** Cena za prikaz: surovine v g na kg, ostalo na kos. */
function cenaZaPrikaz(s: Surovina, c: CenaSurovine, locale: string) {
  const vrednost = c.cenaNaEnoto * (s.enota === "g" ? 1000 : 1);
  return new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(vrednost);
}

/** Vnos nove cene (ročno) in zgodovina cen izbrane surovine. */
function CenaPanel({ s, cene }: { s: Surovina; cene: CenaSurovine[] }) {
  const B = useB();
  const router = useRouter();
  const [cena, setCena] = useState("");
  const [veljaOd, setVeljaOd] = useState(danes());
  const [dobavitelj, setDobavitelj] = useState("");
  const [napake, setNapake] = useState<string[]>([]);
  const [sporocilo, setSporocilo] = useState(false);
  const [poteka, zacni] = useTransition();
  const enotaCene = s.enota === "g" ? B.surovine.naKg : B.surovine.naKos;
  return (
    <div className="flex flex-col gap-3 border-t border-gray-300 pt-3">
      <h3 className="text-xl font-bold">{B.surovine.cena}</h3>
      <div className="grid gap-3 md:grid-cols-3">
        <input
          value={cena}
          onChange={(e) => setCena(e.target.value)}
          inputMode="decimal"
          placeholder={s.enota === "g" ? B.surovine.cenaNaKg : B.surovine.cenaNaKos}
          aria-label={s.enota === "g" ? B.surovine.cenaNaKg : B.surovine.cenaNaKos}
          className={polje}
        />
        <input type="date" value={veljaOd} onChange={(e) => setVeljaOd(e.target.value)} aria-label={B.surovine.veljaOd} className={polje} />
        <input value={dobavitelj} onChange={(e) => setDobavitelj(e.target.value)} placeholder={B.surovine.dobavitelj} aria-label={B.surovine.dobavitelj} className={polje} />
      </div>
      <p className="text-gray-700">{B.surovine.cenaPojasnilo}</p>
      {napake.length > 0 && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napake.join(" ")}</p>}
      {sporocilo && <p className="rounded-lg bg-green-100 p-3 text-lg font-semibold text-green-900">{B.surovine.cenaShranjena}</p>}
      <button
        type="button"
        disabled={poteka || !cena.trim()}
        onClick={() =>
          zacni(async () => {
            const r = await dodajCenoAkcija(s.id, { cena, veljaOd, dobavitelj });
            if (!r.ok) return setNapake(r.napake);
            setNapake([]);
            setSporocilo(true);
            setCena("");
            router.refresh();
          })
        }
        className={`${gumb} self-start bg-gray-200 disabled:opacity-40`}
      >
        {B.surovine.shraniCeno}
      </button>
      {cene.length > 0 && (
        <div>
          <h4 className="font-bold">{B.surovine.zgodovinaCen}</h4>
          <ul className="text-lg">
            {cene.map((c) => (
              <li key={c.id} className="flex flex-wrap gap-x-3 border-b border-gray-200 py-1">
                <span className="font-semibold">{cenaZaPrikaz(s, c, B.locale)} / {enotaCene}</span>
                <span>{new Date(c.veljaOd + "T12:00:00").toLocaleDateString(B.locale)}</span>
                {c.dobavitelj && <span>{c.dobavitelj}</span>}
                {c.vnesel && <span className="text-gray-600">({c.vnesel})</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SeznamSurovin({ naslov, surovine, cene }: { naslov: string; surovine: Surovina[]; cene: CenaSurovine[] }) {
  const B = useB();
  /** Zadnja (najnovejša) cena vsake surovine; seznam je že urejen najnovejše najprej. */
  const trenutna = new Map<string, CenaSurovine>();
  for (const c of cene) if (!trenutna.has(c.surovinaId)) trenutna.set(c.surovinaId, c);
  const prikaziCeno = (s: Surovina) => {
    const c = trenutna.get(s.id);
    return c ? `${cenaZaPrikaz(s, c, B.locale)} / ${s.enota === "g" ? B.surovine.naKg : B.surovine.naKos}` : null;
  };
  const router = useRouter();
  const [iskanje, setIskanje] = useState("");
  const [arhiv, setArhiv] = useState(false);
  const [urejam, setUrejam] = useState<string | null>(null); // id ali "nova"
  const [osnutek, setOsnutek] = useState<Osnutek>(prazen);
  const [napake, setNapake] = useState<string[]>([]);
  const [poteka, zacni] = useTransition();

  const prikaz = isci(
    surovine.filter((s) => arhiv || s.aktivna),
    iskanje,
    (s) => `${s.ime} ${s.kategorija ?? ""}`,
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
    <div className="flex flex-col gap-3 border-y-2 border-green-800 py-4">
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
      <div className="flex gap-2" role="radiogroup" aria-label={B.surovine.vrsta}>
        {VRSTE_SUROVINE.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={osnutek.vrsta === v}
            onClick={() => setOsnutek({ ...osnutek, vrsta: v, enota: v === "surovina" ? osnutek.enota : "kos" })}
            className={`min-h-10 flex-1 rounded-xl px-3 text-lg font-semibold ${osnutek.vrsta === v ? "bg-green-800 text-white" : "bg-gray-200"}`}
          >
            {B.surovine.vrste[v]}
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <input
          value={osnutek.en}
          onChange={(e) => setOsnutek({ ...osnutek, en: e.target.value })}
          placeholder={B.prevodi.imeV("EN")}
          aria-label={B.prevodi.imeV("EN")}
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
      <label className="flex flex-col gap-1 text-base font-semibold">
        {osnutek.enota === "g" ? B.surovine.pakiranjeKg : B.surovine.pakiranjeKos}
        <input
          inputMode="decimal"
          value={osnutek.pakiranje}
          onChange={(e) => setOsnutek({ ...osnutek, pakiranje: e.target.value })}
          placeholder={B.surovine.pakiranjePrimer}
          className={`${polje} w-48 font-normal`}
        />
        <span className="text-sm font-normal text-gray-600">{B.surovine.pakiranjePojasnilo}</span>
      </label>
      {id && <CenaPanel s={surovine.find((x) => x.id === id)!} cene={cene.filter((c) => c.surovinaId === id)} />}
      {napake.length > 0 && (
        <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napake.join(" ")}</p>
      )}
      <SpodnjaVrstica>
        <button
          type="button"
          disabled={poteka}
          onClick={() =>
            izvedi(() => (id ? posodobiSurovinoAkcija(id, vPodatke(osnutek)) : dodajSurovinoAkcija(vPodatke(osnutek))))
          }
          className={`${gumb} order-last flex-1 bg-green-800 text-white disabled:opacity-40`}
        >
          {B.surovine.shrani}
        </button>
        <button type="button" onClick={() => setUrejam(null)} className={`${gumb} bg-gray-200`}>
          {B.surovine.preklici}
        </button>
      </SpodnjaVrstica>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{naslov}</h1>
        {urejam !== "nova" && (
        <button
          type="button"
          onClick={() => {
            setOsnutek(prazen);
            setNapake([]);
            setUrejam("nova");
          }}
          className={`${gumb} ${urejam ? "bg-gray-200" : "bg-green-800 text-white"} max-md:w-full`}
        >
          <Plus size={24} /> {B.surovine.nova}
        </button>
        )}
      </div>
      {urejam === "nova" && obrazec(null)}

      <div className="flex flex-wrap items-center gap-3">
        <IskalnoPolje vrednost={iskanje} naSpremembo={setIskanje} besedilo={B.surovine.iskanje} className="flex-1" />
        <label className="flex min-h-10 items-center gap-2 text-lg">
          <input type="checkbox" checked={arhiv} onChange={(e) => setArhiv(e.target.checked)} className="h-7 w-7" />
          {B.surovine.prikaziArhiv}
        </label>
      </div>

      {prikaz.length === 0 && <p className="text-xl text-gray-600">{B.surovine.ni}</p>}

      {/* Na računalniku tabela, na telefonu in tablici kartice */}
      <table className="hidden w-full text-lg lg:table">
        <thead>
          <tr className="border-b-2 border-gray-300 text-left text-gray-600">
            <th className="py-2 pr-3">{B.surovine.ime}</th>
            <th className="py-2 pr-3">{B.surovine.enota}</th>
            <th className="py-2 pr-3">{B.surovine.vrsta}</th>
            <th className="py-2 pr-3">{B.surovine.kategorija}</th>
            <th className="py-2 pr-3">{B.surovine.cena}</th>
            <th className="py-2 pr-3">{B.recepti.alergeni}</th>
            <th className="py-2 pr-3" />
          </tr>
        </thead>
        <tbody>
          {prikaz.map((s) =>
            urejam === s.id ? (
              <tr key={s.id}>
                <td colSpan={7} className="py-2">
                  {obrazec(s.id)}
                </td>
              </tr>
            ) : (
              <tr key={s.id} className={`border-b border-gray-200 ${s.aktivna ? "" : "text-gray-400"}`}>
                <td className="py-2 pr-3 font-semibold">
                  {s.ime} {!s.aktivna && <span className="text-sm">({B.surovine.vArhivu})</span>}
                  {s.prevodi.en && (
                    <span className="block text-sm font-normal text-gray-600">
                      {s.prevodi.en}
                    </span>
                  )}
                </td>
                <td className="py-2 pr-3">{s.enota}</td>
                <td className="py-2 pr-3">{B.surovine.vrste[s.vrsta]}</td>
                <td className="py-2 pr-3">{s.kategorija}</td>
                <td className="py-2 pr-3">{prikaziCeno(s) ?? <span className="text-gray-500">{B.surovine.brezCene}</span>}</td>
                <td className="py-2 pr-3">{s.alergeni.join(", ")}</td>
                <td className="py-2 pr-3">
                  {gumbi(s)}
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>

      <ul className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-x-8 lg:hidden">
        {prikaz.map((s) => (
          <li key={s.id}>
            {urejam === s.id ? (
              obrazec(s.id)
            ) : (
              <div className={`flex flex-col gap-2 border-t border-gray-300 pt-3 ${s.aktivna ? "" : "opacity-60"}`}>
                <span className="text-xl font-bold">
                  {s.ime} {!s.aktivna && <span className="text-base font-normal">({B.surovine.vArhivu})</span>}
                </span>
                <span className="text-gray-700">
                  {[B.surovine.vrste[s.vrsta], s.enota, s.kategorija, prikaziCeno(s) ?? B.surovine.brezCene, s.alergeni.join(", ")].filter(Boolean).join(", ")}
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
