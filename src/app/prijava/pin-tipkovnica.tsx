"use client";

import { useEffect, useState, useTransition } from "react";
import { Delete } from "lucide-react";
import { useB } from "@/components/jezik";
import { prijava, type StanjePrijave } from "./akcije";

const TIPKE = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "brisi"] as const;

export function PinTipkovnica({ nazaj }: { nazaj: string }) {
  const B = useB();
  const [pin, setPin] = useState("");
  const [stanje, setStanje] = useState<StanjePrijave>({ napaka: null });
  const [preverjam, zacni] = useTransition();
  const [zdaj, setZdaj] = useState(() => Date.now());

  const zaklenjenoSekund =
    stanje.napaka === "zaklenjeno"
      ? Math.max(0, Math.ceil((new Date(stanje.zaklenjenoDo).getTime() - zdaj) / 1000))
      : 0;
  const zaklenjeno = zaklenjenoSekund > 0;

  // Odštevanje med zaklepom
  useEffect(() => {
    if (stanje.napaka !== "zaklenjeno") return;
    const t = setInterval(() => setZdaj(Date.now()), 1000);
    return () => clearInterval(t);
  }, [stanje]);

  function pritisni(tipka: string) {
    if (preverjam || zaklenjeno) return;
    if (tipka === "brisi") {
      setPin((p) => p.slice(0, -1));
      return;
    }
    const nov = (pin + tipka).slice(0, 4);
    setPin(nov);
    if (nov.length === 4) {
      zacni(async () => {
        const rezultat = await prijava(nov, nazaj);
        // Ob uspehu strežnik preusmeri, sem pridemo samo ob napaki.
        setStanje(rezultat);
        setZdaj(Date.now());
        setPin("");
        navigator.vibrate?.(200);
      });
    }
  }

  // Vpis s tipkovnico na računalniku
  useEffect(() => {
    const ob = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) pritisni(e.key);
      else if (e.key === "Backspace") pritisni("brisi");
    };
    window.addEventListener("keydown", ob);
    return () => window.removeEventListener("keydown", ob);
  });

  const sporocilo = preverjam
    ? B.prijava.preverjam
    : zaklenjeno
      ? B.prijava.zaklenjeno(zaklenjenoSekund)
      : stanje.napaka === "napacen"
        ? B.prijava.napacenPin(stanje.preostalo)
        : " ";

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <div className="flex gap-4" role="img" aria-label={B.prijava.vpisano(pin.length)}>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-6 w-6 rounded-full border-2 border-green-800 ${i < pin.length ? "bg-green-800" : ""}`}
          />
        ))}
      </div>

      <p role="status" className={`min-h-14 text-center text-lg font-semibold ${preverjam ? "text-gray-600" : "text-red-700"}`}>
        {sporocilo}
      </p>

      <div className="grid w-full grid-cols-3 gap-3">
        {TIPKE.map((t, i) =>
          t === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => pritisni(t)}
              disabled={preverjam || zaklenjeno}
              aria-label={t === "brisi" ? B.prijava.brisi : t}
              className="flex h-18 items-center justify-center rounded-2xl bg-gray-200 text-3xl font-bold active:bg-gray-300 disabled:opacity-40"
            >
              {t === "brisi" ? <Delete size={30} /> : t}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
