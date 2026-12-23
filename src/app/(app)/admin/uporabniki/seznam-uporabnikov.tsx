"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, CheckCircle2, KeyRound, Pencil, Plus, RotateCcw, Shuffle, ShieldCheck } from "lucide-react";
import { useB } from "@/components/jezik";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { PRAVICE, type DelovnaVloga, type Pravica, type Uporabnik, type Vloga } from "@/lib/podatki/tipi";
import {
  aktivnostUporabnikaAkcija,
  dodajUporabnikaAkcija,
  nastaviPraviceAkcija,
  urediUporabnikaAkcija,
  zamenjajPinAkcija,
  type Rezultat,
} from "./akcije";

const polje = "h-10 min-w-0 rounded-xl border border-gray-300 px-3 text-lg";
const gumb = "flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-lg font-bold";
const izbira = (a: boolean) => `min-h-10 flex-1 rounded-xl px-3 text-lg font-semibold ${a ? "bg-green-800 text-white" : "bg-gray-200"}`;

/** Naključen 4-mestni PIN (strežnik preveri, da ga nima nihče drug). */
const nakljucenPin = () => String(crypto.getRandomValues(new Uint16Array(1))[0] % 10000).padStart(4, "0");

type Odprto = { vrsta: "nov" } | { vrsta: "uredi"; id: string } | { vrsta: "pin"; id: string } | { vrsta: "pravice"; id: string } | null;

export function SeznamUporabnikov({ naslov, uporabniki, vloge, jazId }: { naslov: string; uporabniki: Uporabnik[]; vloge: DelovnaVloga[]; jazId: string }) {
  const B = useB();
  const router = useRouter();
  const [odprto, setOdprto] = useState<Odprto>(null);
  const [ime, setIme] = useState("");
  const [vloga, setVloga] = useState<Vloga>("uporabnik");
  const [pin, setPin] = useState("");
  const [pravice, setPravice] = useState<Pravica[]>([]);
  const [delovne, setDelovne] = useState<string[]>([]);
  const [arhiv, setArhiv] = useState(false);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [sporocilo, setSporocilo] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();

  const odpri = (o: Odprto, u?: Uporabnik) => {
    setOdprto(o);
    setNapaka(null);
    setSporocilo(null);
    setIme(u?.ime ?? "");
    setVloga(u?.vloga ?? "uporabnik");
    setPin("");
    setPravice(u?.pravice ?? []);
    setDelovne(u?.delovneVloge ?? []);
  };

  const izvedi = (fn: () => Promise<Rezultat>, uspeh?: string) =>
    zacni(async () => {
      const r = await fn();
      if (!r.ok) return setNapaka(r.napaka);
      setNapaka(null);
      setOdprto(null);
      setSporocilo(uspeh ?? null);
      router.refresh();
    });

  const pinPolje = (
    <div className="flex flex-wrap gap-2">
      <input
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
        inputMode="numeric"
        autoComplete="off"
        placeholder={B.uporabniki.pin}
        aria-label={B.uporabniki.pin}
        className={`${polje} min-w-48! flex-1 text-center font-mono text-2xl tracking-widest placeholder:text-lg placeholder:tracking-normal`}
      />
      <button type="button" onClick={() => setPin(nakljucenPin())} className={`${gumb} bg-gray-200`}>
        <Shuffle size={22} /> {B.uporabniki.nakljucen}
      </button>
    </div>
  );

  const napakaBlok = napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>;

  const obrazecImeVloga = (
    <>
      <input value={ime} onChange={(e) => setIme(e.target.value)} placeholder={B.uporabniki.ime} aria-label={B.uporabniki.ime} className={polje} />
      <div className="flex gap-2" role="radiogroup" aria-label={B.uporabniki.vloga}>
        {(["uporabnik", "admin"] as const).map((v) => (
          <button key={v} type="button" role="radio" aria-checked={vloga === v} onClick={() => setVloga(v)} className={izbira(vloga === v)}>
            {B.uporabniki.vloge[v]}
          </button>
        ))}
      </div>
      <fieldset className="flex flex-col">
        <legend className="text-base font-semibold text-gray-700">{B.uporabniki.delovneVloge}</legend>
        {vloge.map((v) => (
          <label key={v.id} className="flex min-h-10 items-center gap-3 text-lg">
            <input
              type="checkbox"
              checked={delovne.includes(v.id)}
              onChange={(e) => setDelovne(e.target.checked ? [...delovne, v.id] : delovne.filter((x) => x !== v.id))}
              className="h-7 w-7"
            />
            {v.ime}
          </label>
        ))}
      </fieldset>
    </>
  );

  const prikaz = uporabniki.filter((u) => arhiv || u.aktiven);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{naslov}</h1>
        {odprto?.vrsta !== "nov" && (
          <button type="button" onClick={() => odpri({ vrsta: "nov" })} className={`${gumb} ${odprto ? "bg-gray-200" : "bg-green-800 text-white"} max-md:w-full`}>
            <Plus size={24} /> {B.uporabniki.nov}
          </button>
        )}
      </div>
      {sporocilo && (
        <p className="flex items-center gap-2 rounded-xl bg-green-100 p-3 text-lg font-semibold text-green-900">
          <CheckCircle2 size={24} /> {sporocilo}
        </p>
      )}
      {odprto?.vrsta === "nov" && (
        <section className="flex flex-col gap-3 border-y-2 border-green-800 py-4 lg:max-w-3xl">
          <h2 className="text-xl font-bold">{B.uporabniki.nov}</h2>
          {obrazecImeVloga}
          {pinPolje}
          <p className="text-gray-700">{B.uporabniki.pinNamig}</p>
          {napakaBlok}
          <SpodnjaVrstica>
            <button
              type="button"
              disabled={poteka}
              onClick={() => izvedi(() => dodajUporabnikaAkcija({ ime, vloga, pin, delovneVloge: delovne }), B.uporabniki.dodano)}
              className={`${gumb} order-last flex-1 bg-green-800 text-white disabled:opacity-40`}
            >
              {B.uporabniki.shrani}
            </button>
            <button type="button" onClick={() => setOdprto(null)} className={`${gumb} bg-gray-200`}>
              {B.uporabniki.preklici}
            </button>
          </SpodnjaVrstica>
        </section>
      )}

      <label className="flex min-h-10 items-center gap-2 text-lg">
        <input type="checkbox" checked={arhiv} onChange={(e) => setArhiv(e.target.checked)} className="h-7 w-7" />
        {B.uporabniki.prikaziArhiv}
      </label>

      <ul className="grid gap-x-8 gap-y-6 md:grid-cols-2 md:items-start xl:grid-cols-3">
        {prikaz.map((u) => {
          const urejam = odprto && "id" in odprto && odprto.id === u.id;
          return (
            <li key={u.id} className={`flex flex-col gap-3 border-t border-gray-300 pt-4 ${u.aktiven ? "" : "opacity-60"}`}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-bold">
                  {u.ime} {u.id === jazId && <span className="text-base font-normal text-gray-600">({B.uporabniki.ti})</span>}
                </span>
                <span className={`rounded-full px-3 py-1 text-sm font-bold ${u.vloga === "admin" ? "bg-green-100 text-green-900" : "bg-gray-100"}`}>
                  {B.uporabniki.vloge[u.vloga]}
                </span>
              </div>
              {!u.aktiven && <span className="text-gray-700">{B.uporabniki.vArhivu}</span>}
              {!urejam && (
                <span className="text-gray-700">
                  {vloge.filter((v) => u.delovneVloge.includes(v.id)).map((v) => v.ime).join(", ")}
                </span>
              )}

              {urejam && odprto.vrsta === "uredi" && (
                <div className="flex flex-col gap-3">
                  {obrazecImeVloga}
                  {napakaBlok}
                  <SpodnjaVrstica>
                    <button
                      type="button"
                      disabled={poteka}
                      onClick={() => izvedi(() => urediUporabnikaAkcija(u.id, { ime, vloga, delovneVloge: delovne }))}
                      className={`${gumb} order-last flex-1 bg-green-800 text-white disabled:opacity-40`}
                    >
                      {B.uporabniki.shrani}
                    </button>
                    <button type="button" onClick={() => setOdprto(null)} className={`${gumb} bg-gray-200`}>
                      {B.uporabniki.preklici}
                    </button>
                  </SpodnjaVrstica>
                </div>
              )}

              {urejam && odprto.vrsta === "pin" && (
                <div className="flex flex-col gap-3">
                  {pinPolje}
                  <p className="text-gray-700">{B.uporabniki.pinNamig}</p>
                  {napakaBlok}
                  <SpodnjaVrstica>
                    <button
                      type="button"
                      disabled={poteka || pin.length !== 4}
                      onClick={() => izvedi(() => zamenjajPinAkcija(u.id, pin), B.uporabniki.pinZamenjan)}
                      className={`${gumb} order-last flex-1 bg-green-800 text-white disabled:opacity-40`}
                    >
                      {B.uporabniki.shraniPin}
                    </button>
                    <button type="button" onClick={() => setOdprto(null)} className={`${gumb} bg-gray-200`}>
                      {B.uporabniki.preklici}
                    </button>
                  </SpodnjaVrstica>
                </div>
              )}

              {urejam && odprto.vrsta === "pravice" && (
                <div className="flex flex-col gap-3">
                  {u.vloga === "admin" ? (
                    <p className="text-lg">{B.uporabniki.praviceAdmin}</p>
                  ) : (
                    <>
                      <p className="text-gray-700">{B.uporabniki.pravicePojasnilo}</p>
                      {PRAVICE.map((p) => (
                        <label key={p} className="flex min-h-10 items-center gap-3 text-lg">
                          <input
                            type="checkbox"
                            checked={pravice.includes(p)}
                            onChange={(e) => setPravice(e.target.checked ? [...pravice, p] : pravice.filter((x) => x !== p))}
                            className="h-7 w-7"
                          />
                          {B.uporabniki.pravicaImena[p]}
                        </label>
                      ))}
                    </>
                  )}
                  {napakaBlok}
                  <SpodnjaVrstica>
                    {u.vloga !== "admin" && (
                      <button
                        type="button"
                        disabled={poteka}
                        onClick={() => izvedi(() => nastaviPraviceAkcija(u.id, pravice), B.uporabniki.praviceShranjene)}
                        className={`${gumb} order-last flex-1 bg-green-800 text-white disabled:opacity-40`}
                      >
                        {B.uporabniki.shrani}
                      </button>
                    )}
                    <button type="button" onClick={() => setOdprto(null)} className={`${gumb} bg-gray-200`}>
                      {B.uporabniki.preklici}
                    </button>
                  </SpodnjaVrstica>
                </div>
              )}

              {!urejam && (
                <div className="grid grid-cols-2 gap-2">
                  {u.aktiven && (
                    <>
                      <button type="button" onClick={() => odpri({ vrsta: "uredi", id: u.id }, u)} className={`${gumb} bg-gray-200`}>
                        <Pencil size={20} /> {B.uporabniki.uredi}
                      </button>
                      <button type="button" onClick={() => odpri({ vrsta: "pin", id: u.id }, u)} className={`${gumb} bg-gray-200`}>
                        <KeyRound size={20} /> {B.uporabniki.novPin}
                      </button>
                      <button type="button" onClick={() => odpri({ vrsta: "pravice", id: u.id }, u)} className={`${gumb} bg-gray-200`}>
                        <ShieldCheck size={20} /> {B.uporabniki.pravice}
                      </button>
                    </>
                  )}
                  {u.id !== jazId && (
                    <button
                      type="button"
                      disabled={poteka}
                      onClick={() => izvedi(() => aktivnostUporabnikaAkcija(u.id, !u.aktiven))}
                      className={`${gumb} bg-gray-200 disabled:opacity-40`}
                    >
                      {u.aktiven ? <Archive size={20} /> : <RotateCcw size={20} />}
                      {u.aktiven ? B.uporabniki.arhiviraj : B.uporabniki.obnovi}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {odprto === null && napakaBlok}
    </div>
  );
}
