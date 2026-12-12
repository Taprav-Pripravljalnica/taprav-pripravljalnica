"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, Undo2 } from "lucide-react";
import { useB } from "@/components/jezik";
import type { PodatkiIzdaj } from "@/lib/izdaje-streznik";
import type { NarociloKupca, StatusNarocila } from "@/lib/podatki/tipi";
import { dodajNarociloAkcija, izdajAkcija, nastaviStatusNarocilaAkcija, stornirajIzdajoAkcija, type RezultatIzdaj } from "./akcije";

const polje = "h-10 max-w-full rounded-xl border border-gray-300 px-3 text-lg font-normal";
const gumb = "min-h-10 rounded-xl bg-green-800 px-4 text-lg font-bold text-white disabled:opacity-40";
const manjsi = "flex min-h-11 items-center gap-1 rounded-lg bg-gray-200 px-3 text-base font-semibold disabled:opacity-40";
const datumKratko = (d: string) => `${Number(d.slice(8, 10))}. ${Number(d.slice(5, 7))}.`;

export function Izdaje({ podatki, danes }: { podatki: PodatkiIzdaj; danes: string }) {
  const B = useB();
  const router = useRouter();
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  const aktivni = podatki.kupci.filter((k) => k.aktiven);
  const kupec = (id: string) => podatki.kupci.find((k) => k.id === id)?.ime ?? "?";
  const izdelek = (r: string, e: string) => {
    const i = podatki.izdelki.find((x) => x.receptId === r && x.embalazaKljuc === e);
    return i ? `${i.recept} · ${i.embalaza}` : "?";
  };

  const izvedi = (fn: () => Promise<RezultatIzdaj>, poUspehu?: () => void) =>
    zacni(async () => {
      const r = await fn();
      if (!r.ok) return setNapaka(r.napaka);
      setNapaka(null);
      poUspehu?.();
      router.refresh();
    });

  const odprta = podatki.narocila.filter((n) => n.status === "odprto");
  const ostala = podatki.narocila.filter((n) => n.status !== "odprto").slice(0, 10);

  // Izdaja (prosta ali iz naročila): ob izbiri naročila se izpolni vse razen količine, ki je preostanek
  const [naKupec, setNaKupec] = useState(aktivni[0]?.id ?? "");
  const [naIzdelek, setNaIzdelek] = useState("0");
  const [naKol, setNaKol] = useState("");
  const [naDatum, setNaDatum] = useState(danes);
  const [naNarocilo, setNaNarocilo] = useState<string | null>(null);
  const [naOpomba, setNaOpomba] = useState("");

  // Novo naročilo
  const [nKupec, setNKupec] = useState(aktivni[0]?.id ?? "");
  const [nIzdelek, setNIzdelek] = useState("0");
  const [nKol, setNKol] = useState("");
  const [nRok, setNRok] = useState("");
  const [nOpomba, setNOpomba] = useState("");

  const izDelek = (i: string) => podatki.izdelki[Number(i)];

  function izdajIzNarocila(n: NarociloKupca) {
    const i = podatki.izdelki.findIndex((x) => x.receptId === n.receptId && x.embalazaKljuc === n.embalazaKljuc);
    setNaKupec(n.kupecId);
    setNaIzdelek(String(Math.max(i, 0)));
    setNaKol(String(n.kolicina - n.izdano));
    setNaNarocilo(n.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const izbiraKupca = (v: string, set: (x: string) => void) => (
    <select value={v} onChange={(e) => set(e.target.value)} className={`${polje} max-w-xs`}>
      {aktivni.map((k) => (
        <option key={k.id} value={k.id}>{k.ime}</option>
      ))}
    </select>
  );
  const izbiraIzdelka = (v: string, set: (x: string) => void, onemogoceno = false) => (
    <select value={v} onChange={(e) => set(e.target.value)} disabled={onemogoceno} className={`${polje} max-w-xs`}>
      {podatki.izdelki.map((i, ix) => (
        <option key={`${i.receptId}|${i.embalazaKljuc}`} value={ix}>{i.recept} · {i.embalaza}</option>
      ))}
    </select>
  );
  const oznaka = "flex flex-col gap-1 text-base font-semibold";

  if (aktivni.length === 0) return <p className="rounded-xl bg-amber-100 p-4 text-lg">{B.izdaje.brezKupcev}</p>;

  return (
    <div className="flex flex-col gap-5">
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      <div className="flex flex-col gap-3 rounded-xl border-2 border-green-800 p-4">
        <h2 className="text-2xl font-bold">{naNarocilo ? B.izdaje.izdajIzNarocila : B.izdaje.novaIzdaja}</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className={oznaka}>{B.izdaje.kupec}{izbiraKupca(naKupec, setNaKupec)}</label>
          <label className={oznaka}>{B.izdaje.izdelek}{izbiraIzdelka(naIzdelek, setNaIzdelek)}</label>
          <label className={oznaka}>
            {B.izdaje.kolicina}
            <input inputMode="numeric" value={naKol} onChange={(e) => setNaKol(e.target.value)} className={`${polje} w-28`} />
          </label>
          <label className={oznaka}>
            {B.izdaje.datum}
            <input type="date" max={danes} value={naDatum} onChange={(e) => setNaDatum(e.target.value)} className={polje} />
          </label>
          <label className={oznaka}>
            {B.izdaje.opomba}
            <input value={naOpomba} onChange={(e) => setNaOpomba(e.target.value)} className={`${polje} w-56`} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={poteka || !naKol.trim() || !izDelek(naIzdelek)}
            onClick={() =>
              izvedi(
                () => izdajAkcija({ kupecId: naKupec, receptId: izDelek(naIzdelek).receptId, embalazaKljuc: izDelek(naIzdelek).embalazaKljuc, kolicina: naKol, datum: naDatum, narociloId: naNarocilo, opomba: naOpomba }),
                () => { setNaKol(""); setNaNarocilo(null); setNaOpomba(""); },
              )
            }
            className={gumb}
          >
            {B.izdaje.izdaj}
          </button>
          {naNarocilo && (
            <button type="button" onClick={() => { setNaNarocilo(null); setNaKol(""); }} className={manjsi}>
              {B.izdaje.brezNarocila}
            </button>
          )}
        </div>
      </div>

      <details className="rounded-xl border border-gray-300 p-3">
        <summary className="cursor-pointer text-2xl font-bold">{B.zaloga.naslov}</summary>
        <ul className="mt-2 flex flex-col gap-1">
          {podatki.zaloga.map((i) => (
            <li key={i.kljuc} className="flex justify-between gap-3 text-lg">
              <span>{i.recept} · {i.embalaza}</span>
              <b>{i.stanje}</b>
            </li>
          ))}
        </ul>
      </details>

      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold">{B.izdaje.odprtaNarocila}</h2>
        {odprta.length === 0 && <p className="text-gray-600">{B.izdaje.brezNarocil}</p>}
        <ul className="flex flex-col gap-2">
          {odprta.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-300 p-3">
              <span className="flex flex-1 flex-col">
                <span className="text-lg font-bold">{kupec(n.kupecId)} · {izdelek(n.receptId, n.embalazaKljuc)}</span>
                <span className="text-gray-700">
                  {B.izdaje.izdano}: <b>{n.izdano} / {n.kolicina}</b>
                  {n.rok && ` · ${B.izdaje.rok} ${datumKratko(n.rok)}`}
                  {n.rok && n.rok < danes && <b className="ml-1 text-red-800">({B.izdaje.zamuja})</b>}
                  {n.opomba && ` · ${n.opomba}`}
                </span>
              </span>
              <button type="button" disabled={poteka} onClick={() => izdajIzNarocila(n)} className={gumb}>{B.izdaje.izdaj}…</button>
              <button type="button" disabled={poteka} onClick={() => izvedi(() => nastaviStatusNarocilaAkcija(n.id, "preklicano" as StatusNarocila))} className={manjsi}>
                <Ban size={18} /> {B.izdaje.preklici}
              </button>
            </li>
          ))}
        </ul>
        {ostala.length > 0 && (
          <details className="text-gray-700">
            <summary className="cursor-pointer text-lg font-semibold">{B.izdaje.zakljucenaNarocila}</summary>
            <ul className="mt-2 flex flex-col gap-1">
              {ostala.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center gap-2">
                  <span>{kupec(n.kupecId)} · {izdelek(n.receptId, n.embalazaKljuc)} · {n.izdano}/{n.kolicina} · {n.status === "zaprto" ? B.izdaje.zaprto : B.izdaje.preklicano}</span>
                  {n.status === "preklicano" && (
                    <button type="button" disabled={poteka} onClick={() => izvedi(() => nastaviStatusNarocilaAkcija(n.id, "odprto"))} className={manjsi}>
                      <Undo2 size={16} /> {B.izdaje.odpri}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-gray-300 p-4">
        <h2 className="text-2xl font-bold">{B.izdaje.novoNarocilo}</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className={oznaka}>{B.izdaje.kupec}{izbiraKupca(nKupec, setNKupec)}</label>
          <label className={oznaka}>{B.izdaje.izdelek}{izbiraIzdelka(nIzdelek, setNIzdelek)}</label>
          <label className={oznaka}>
            {B.izdaje.kolicina}
            <input inputMode="numeric" value={nKol} onChange={(e) => setNKol(e.target.value)} className={`${polje} w-28`} />
          </label>
          <label className={oznaka}>
            {B.izdaje.rok}
            <input type="date" value={nRok} onChange={(e) => setNRok(e.target.value)} className={polje} />
          </label>
          <label className={oznaka}>
            {B.izdaje.opomba}
            <input value={nOpomba} onChange={(e) => setNOpomba(e.target.value)} className={`${polje} w-56`} />
          </label>
          <button
            type="button"
            disabled={poteka || !nKol.trim() || !izDelek(nIzdelek)}
            onClick={() =>
              izvedi(
                () => dodajNarociloAkcija({ kupecId: nKupec, receptId: izDelek(nIzdelek).receptId, embalazaKljuc: izDelek(nIzdelek).embalazaKljuc, kolicina: nKol, rok: nRok, opomba: nOpomba }),
                () => { setNKol(""); setNRok(""); setNOpomba(""); },
              )
            }
            className={gumb}
          >
            {B.izdaje.dodajNarocilo}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold">{B.izdaje.zadnjeIzdaje}</h2>
        {podatki.izdaje.length === 0 && <p className="text-gray-600">{B.izdaje.brezIzdaj}</p>}
        <ul className="flex flex-col gap-2">
          {podatki.izdaje.map((i) => {
            const storniran = podatki.izdaje.some((x) => x.stornoOd === i.id);
            return (
              <li key={i.id} className={`flex flex-wrap items-center gap-3 rounded-xl border border-gray-300 p-3 ${i.stornoOd || storniran ? "text-gray-500" : ""}`}>
                <span className="flex flex-1 flex-col">
                  <span className={`text-lg font-bold ${storniran ? "line-through" : ""}`}>
                    {datumKratko(i.datum)} · {kupec(i.kupecId)} · {izdelek(i.receptId, i.embalazaKljuc)} · {i.kolicina > 0 ? "+" : ""}{i.kolicina}
                  </span>
                  <span className="text-sm">
                    {i.vnesel}{i.stornoOd && ` · ${B.izdaje.storno}`}{i.opomba && ` · ${i.opomba}`}
                  </span>
                </span>
                {!i.stornoOd && !storniran && (
                  <button type="button" disabled={poteka} onClick={() => izvedi(() => stornirajIzdajoAkcija(i.id))} className={manjsi}>
                    <Undo2 size={18} /> {B.izdaje.stornirajGumb}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
