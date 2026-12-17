"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useB } from "@/components/jezik";
import { VRSTE_ODSOTNOSTI, type VrstaOdsotnosti } from "@/lib/podatki/tipi";
import type { StanjeUrnika } from "@/lib/urnik";
import {
  arhivirajUrnikAkcija,
  dodajOdsotnostAkcija,
  dodajUrnikAkcija,
  dodajVlogoAkcija,
  prekliciOdsotnostAkcija,
  urediVlogoAkcija,
  type Rezultat,
} from "./akcije";

const polje = "h-10 min-w-0 rounded-xl border border-gray-300 bg-white px-3 text-lg";
const gumb = "flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-lg font-bold";
const glavni = `${gumb} bg-green-800 text-white disabled:opacity-40`;
const razdelek = "flex flex-col gap-3 rounded-xl border border-gray-300 p-4";
const vrstica = "flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-2 text-lg";

const datum = (d: string) => new Intl.DateTimeFormat("sl-SI", { timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

export function VlogeInUrnik({ uporabniki, vloge, urniki, odsotnosti }: StanjeUrnika) {
  const B = useB();
  const router = useRouter();
  const [napaka, setNapaka] = useState<{ kje: string; besedilo: string } | null>(null);
  const [poteka, zacni] = useTransition();

  const [novaVloga, setNovaVloga] = useState("");
  const [urejam, setUrejam] = useState<{ id: string; ime: string } | null>(null);
  const [kdo, setKdo] = useState("");
  const [dnevi, setDnevi] = useState<number[]>([1, 2, 3, 4, 5]);
  const [od, setOd] = useState("07:00");
  const [do_, setDo] = useState("15:00");
  const [oseba, setOseba] = useState("");
  const [odsOd, setOdsOd] = useState("");
  const [odsDo, setOdsDo] = useState("");
  const [vrsta, setVrsta] = useState<VrstaOdsotnosti>("dopust");

  const izvedi = (kje: string, fn: () => Promise<Rezultat>, potem?: () => void) =>
    zacni(async () => {
      const r = await fn();
      if (!r.ok) return setNapaka({ kje, besedilo: r.napaka });
      setNapaka(null);
      potem?.();
      router.refresh();
    });
  const napakaPri = (kje: string) =>
    napaka?.kje === kje && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka.besedilo}</p>;

  const aktivni = uporabniki.filter((u) => u.aktiven);
  const aktivne = vloge.filter((v) => v.aktivna);
  const imeOsebe = (id: string) => uporabniki.find((u) => u.id === id)?.ime ?? "?";

  return (
    <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2 2xl:items-start">
      <section className={razdelek}>
        <h2 className="text-2xl font-bold">{B.urnik.vloge}</h2>
        {vloge.map((v) => (
          <div key={v.id} className={vrstica}>
            {urejam?.id === v.id ? (
              <>
                <input value={urejam.ime} onChange={(e) => setUrejam({ id: v.id, ime: e.target.value })} aria-label={B.urnik.imeVloge} className={`${polje} flex-1`} />
                <button type="button" disabled={poteka} onClick={() => izvedi("vloge", () => urediVlogoAkcija(v.id, { ime: urejam.ime }), () => setUrejam(null))} className={glavni}>
                  {B.urnik.shrani}
                </button>
              </>
            ) : (
              <>
                <span className={`flex flex-1 flex-col ${v.aktivna ? "" : "opacity-60"}`}>
                  <span className="font-semibold">{v.ime}</span>
                  <span className="text-base text-gray-600">
                    {v.aktivna ? aktivni.filter((u) => u.delovneVloge.includes(v.id)).map((u) => u.ime).join(", ") || B.urnik.nihce : B.urnik.vArhivu}
                  </span>
                </span>
                <button type="button" aria-label={`${B.urnik.preimenuj}: ${v.ime}`} onClick={() => setUrejam({ id: v.id, ime: v.ime })} className={`${gumb} bg-gray-200`}>
                  <Pencil size={20} />
                </button>
                <button
                  type="button"
                  disabled={poteka}
                  aria-label={`${v.aktivna ? B.urnik.arhiviraj : B.urnik.obnovi}: ${v.ime}`}
                  onClick={() => izvedi("vloge", () => urediVlogoAkcija(v.id, { aktivna: !v.aktivna }))}
                  className={`${gumb} bg-gray-200 disabled:opacity-40`}
                >
                  {v.aktivna ? <Archive size={20} /> : <RotateCcw size={20} />}
                </button>
              </>
            )}
          </div>
        ))}
        <div className="flex gap-2">
          <input value={novaVloga} onChange={(e) => setNovaVloga(e.target.value)} placeholder={B.urnik.novaVloga} aria-label={B.urnik.novaVloga} className={`${polje} flex-1`} />
          <button type="button" disabled={poteka} onClick={() => izvedi("vloge", () => dodajVlogoAkcija(novaVloga), () => setNovaVloga(""))} className={glavni}>
            <Plus size={22} /> {B.urnik.dodaj}
          </button>
        </div>
        {napakaPri("vloge")}
      </section>

      <section className={razdelek}>
        <h2 className="text-2xl font-bold">{B.urnik.urnik}</h2>
        {urniki.length === 0 && <p className="text-lg text-gray-600">{B.urnik.niUrnika}</p>}
        {urniki.map((u) => {
          const ime = u.uporabnikId ? imeOsebe(u.uporabnikId) : (vloge.find((v) => v.id === u.vlogaId)?.ime ?? "?");
          return (
            <div key={u.id} className={vrstica}>
              <span className="flex-1">
                <b>{ime}</b>: {u.dnevi.map((d) => B.fiksne.dnevi[d - 1].slice(0, 3)).join(", ")}
                {(u.od || u.do_) && ` · ${u.od ?? ""}–${u.do_ ?? ""}`}
              </span>
              <button type="button" disabled={poteka} aria-label={`${B.urnik.odstrani}: ${ime}`} onClick={() => izvedi("urnik", () => arhivirajUrnikAkcija(u.id))} className={`${gumb} bg-gray-200 text-red-800 disabled:opacity-40`}>
                <Trash2 size={20} />
              </button>
            </div>
          );
        })}
        <select value={kdo} onChange={(e) => setKdo(e.target.value)} aria-label={B.urnik.kdo} className={polje}>
          <option value="">{B.urnik.kdo}</option>
          <optgroup label={B.urnik.vloge}>
            {aktivne.map((v) => (
              <option key={v.id} value={`v:${v.id}`}>{v.ime}</option>
            ))}
          </optgroup>
          <optgroup label={B.urnik.osebe}>
            {aktivni.map((u) => (
              <option key={u.id} value={`u:${u.id}`}>{u.ime}</option>
            ))}
          </optgroup>
        </select>
        <div className="grid grid-cols-7 gap-1" role="group" aria-label={B.urnik.dnevi}>
          {B.fiksne.dnevi.map((ime, i) => {
            const d = i + 1;
            const izbran = dnevi.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={izbran}
                aria-label={ime}
                onClick={() => setDnevi(izbran ? dnevi.filter((x) => x !== d) : [...dnevi, d])}
                className={`min-h-10 min-w-0 rounded-xl text-base font-semibold ${izbran ? "bg-green-800 text-white" : "bg-gray-200"}`}
              >
                {ime.slice(0, 3)}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <input type="time" value={od} onChange={(e) => setOd(e.target.value)} aria-label={B.urnik.od} className={`${polje} flex-1`} />
          <span>–</span>
          <input type="time" value={do_} onChange={(e) => setDo(e.target.value)} aria-label={B.urnik.do} className={`${polje} flex-1`} />
        </div>
        <button type="button" disabled={poteka} onClick={() => izvedi("urnik", () => dodajUrnikAkcija({ kdo, dnevi, od, do_ }), () => setKdo(""))} className={glavni}>
          <Plus size={22} /> {B.urnik.dodajUrnik}
        </button>
        {napakaPri("urnik")}
      </section>

      <section className={razdelek}>
        <h2 className="text-2xl font-bold">{B.urnik.odsotnosti}</h2>
        {odsotnosti.length === 0 && <p className="text-lg text-gray-600">{B.urnik.niOdsotnosti}</p>}
        {odsotnosti.map((o) => (
          <div key={o.id} className={vrstica}>
            <span className="flex-1">
              <b>{imeOsebe(o.uporabnikId)}</b>: {datum(o.od)}
              {o.do_ !== o.od && `–${datum(o.do_)}`} · {B.urnik.vrste[o.vrsta]}
            </span>
            <button type="button" disabled={poteka} aria-label={`${B.urnik.preklici}: ${imeOsebe(o.uporabnikId)}`} onClick={() => izvedi("odsotnosti", () => prekliciOdsotnostAkcija(o.id))} className={`${gumb} bg-gray-200 text-red-800 disabled:opacity-40`}>
              <Trash2 size={20} />
            </button>
          </div>
        ))}
        <select value={oseba} onChange={(e) => setOseba(e.target.value)} aria-label={B.urnik.oseba} className={polje}>
          <option value="">{B.urnik.oseba}</option>
          {aktivni.map((u) => (
            <option key={u.id} value={u.id}>{u.ime}</option>
          ))}
        </select>
        <select value={vrsta} onChange={(e) => setVrsta(e.target.value as VrstaOdsotnosti)} aria-label={B.urnik.vrsta} className={polje}>
          {VRSTE_ODSOTNOSTI.map((v) => (
            <option key={v} value={v}>{B.urnik.vrste[v]}</option>
          ))}
        </select>
        <div className="flex flex-wrap gap-2">
          {([["od", odsOd, setOdsOd], ["do", odsDo, setOdsDo]] as const).map(([k, v, set]) => (
            <label key={k} className="flex flex-1 flex-col text-base font-semibold text-gray-700">
              {B.urnik[k]}
              <input type="date" value={v} onChange={(e) => set(e.target.value)} className={polje} />
            </label>
          ))}
        </div>
        <button
          type="button"
          disabled={poteka}
          onClick={() =>
            izvedi("odsotnosti", () => dodajOdsotnostAkcija({ uporabnikId: oseba, od: odsOd, do_: odsDo, vrsta }), () => {
              setOseba("");
              setOdsOd("");
              setOdsDo("");
            })
          }
          className={glavni}
        >
          <Plus size={22} /> {B.urnik.dodajOdsotnost}
        </button>
        {napakaPri("odsotnosti")}
      </section>
    </div>
  );
}
