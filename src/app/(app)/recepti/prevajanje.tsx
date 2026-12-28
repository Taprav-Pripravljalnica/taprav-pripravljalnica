"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { useB } from "@/components/jezik";
import { varenPrevod } from "@/lib/prevod-recepta";
import { dopolniPrevodeSurovinAkcija, dopolniPrevodReceptaAkcija, manjkajociPrevodiAkcija } from "./akcije";

// Prevaja Chromov vgrajeni prevajalnik (brez AI storitve in brez ključa); prevod se shrani v bazo,
// zato angleščino vidijo vsi telefoni. Tipov za Translator v TypeScriptu še ni.
interface Prevajalnik {
  translate(besedilo: string): Promise<string>;
  destroy(): void;
}
interface PrevajalnikRazred {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(o: { sourceLanguage: string; targetLanguage: string; monitor?: (m: EventTarget) => void }): Promise<Prevajalnik>;
}
const PAR = { sourceLanguage: "sl", targetLanguage: "en" };
const razred = () => (globalThis as unknown as { Translator?: PrevajalnikRazred }).Translator;

type Manjkajoce = {
  recepti: { id: string; verzija: number; nizi: string[] }[];
  surovine: { id: string; ime: string }[];
};
const stevilo = (m: Manjkajoce) => m.surovine.length + m.recepti.reduce((a, r) => a + r.nizi.length, 0);

// Samodejni zagon največ enkrat na nalaganje aplikacije.
let samodejnoZagnano = false;

/** Prevede dele med spremenljivkami {…} posebej in jih spet sestavi (presledki ostanejo). */
async function prevediPoDelih(t: Prevajalnik, sl: string) {
  const deli = await Promise.all(
    sl.split(/(\{[^}]*\})/).map(async (d, i) => {
      if (i % 2 === 1 || !/\p{L}/u.test(d)) return d;
      const [, pred, jedro, po] = /^(\s*)([\s\S]*?)(\s*)$/.exec(d)!;
      return pred + (await t.translate(jedro)) + po;
    }),
  );
  return deli.join("");
}

/** Varen prevod ali null (potem polje ostane prazno in se pokaže slovenščina). */
async function prevediVarno(t: Prevajalnik, sl: string, predpomnilnik: Map<string, string | null>) {
  if (predpomnilnik.has(sl)) return predpomnilnik.get(sl)!;
  let en = await t.translate(sl);
  if (!varenPrevod(sl, en)) en = await prevediPoDelih(t, sl);
  const rez = varenPrevod(sl, en) ? en.trim() : null;
  predpomnilnik.set(sl, rez);
  return rez;
}

export function Prevajanje() {
  const B = useB();
  const router = useRouter();
  const pot = usePathname();
  const [manjka, setManjka] = useState<Manjkajoce | null>(null);
  const [napredek, setNapredek] = useState<string | null>(null);
  const [sporocilo, setSporocilo] = useState<string | null>(null);
  const [tece, setTece] = useState(false);
  const preklic = useRef(false);
  const prevajalnik = useRef<Prevajalnik | null>(null);

  async function zazeni(podatki: Manjkajoce) {
    const T = razred();
    if (!T) return;
    const skupaj = stevilo(podatki);
    setTece(true);
    setSporocilo(null);
    setNapredek(B.prevodi.prevajam(0, skupaj));
    let t: Prevajalnik;
    try {
      // create mora biti prvi klic po pritisku gumba (prenos paketa potrebuje uporabnikovo dejanje).
      t = await T.create({
        ...PAR,
        monitor(m) {
          m.addEventListener("downloadprogress", (e) =>
            setNapredek(B.prevodi.pripravljam(Math.round(((e as ProgressEvent).loaded || 0) * 100))),
          );
        },
      });
    } catch {
      setTece(false);
      setNapredek(null);
      if (!preklic.current) setSporocilo(B.prevodi.niZagnan);
      return;
    }
    if (preklic.current) {
      t.destroy();
      return;
    }
    prevajalnik.current = t;
    const predpomnilnik = new Map<string, string | null>();
    let narejeno = 0;
    let prevedeno = 0;
    const korak = () => setNapredek(B.prevodi.prevajam(Math.min(++narejeno, skupaj), skupaj));
    setNapredek(B.prevodi.prevajam(0, skupaj));
    try {
      const imena: Record<string, string> = {};
      for (const s of podatki.surovine) {
        if (preklic.current) return;
        const en = await prevediVarno(t, s.ime, predpomnilnik);
        if (en) imena[s.id] = en;
        korak();
      }
      if (Object.keys(imena).length) {
        const rez = await dopolniPrevodeSurovinAkcija(imena).catch(() => null);
        if (rez?.ok) prevedeno += rez.vrednost;
      }
      for (const r of podatki.recepti) {
        const slovar: Record<string, string> = {};
        for (const sl of r.nizi) {
          if (preklic.current) return;
          const en = await prevediVarno(t, sl, predpomnilnik);
          if (en) slovar[sl] = en;
          korak();
        }
        if (!Object.keys(slovar).length) continue;
        // Napaka pri enem receptu (npr. medtem spremenjen) ne ustavi ostalih.
        const rez = await dopolniPrevodReceptaAkcija(r.id, r.verzija, slovar).catch(() => null);
        if (rez?.ok) prevedeno += r.nizi.length - rez.vrednost;
      }
      setSporocilo(B.prevodi.konec(prevedeno, skupaj - prevedeno));
      setManjka(null);
      router.refresh();
    } catch {
      if (!preklic.current) setSporocilo(B.prevodi.niZagnan);
    } finally {
      if (prevajalnik.current === t) {
        t.destroy();
        prevajalnik.current = null;
      }
      if (!preklic.current) {
        setTece(false);
        setNapredek(null);
      }
    }
  }

  useEffect(() => {
    preklic.current = false;
    let preklicano = false;
    (async () => {
      const T = razred();
      if (!T) return;
      const stanje = await T.availability(PAR).catch(() => "unavailable");
      if (preklicano || stanje === "unavailable") return;
      const r = await manjkajociPrevodiAkcija().catch(() => null);
      if (preklicano || !r?.ok || !stevilo(r.vrednost)) return;
      setManjka(r.vrednost);
      if (stanje === "available" && !samodejnoZagnano) {
        samodejnoZagnano = true;
        await zazeni(r.vrednost);
      }
    })();
    return () => {
      preklicano = true;
      preklic.current = true;
      prevajalnik.current?.destroy();
      prevajalnik.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- zažene se enkrat ob prikazu
  }, []);

  if (pot !== "/recepti" || (!manjka && !sporocilo && !tece)) return null;
  return (
    <div className="mx-4 mt-4 flex flex-col gap-2 rounded-xl bg-amber-100 p-3 text-amber-950 lg:ml-32">
      {manjka && !tece && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg font-semibold">{B.prevodi.brez(stevilo(manjka))}</p>
          <button
            type="button"
            onClick={() => zazeni(manjka)}
            className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-green-800 px-5 text-xl font-bold text-white"
          >
            <Languages size={24} /> {B.prevodi.prevedi}
          </button>
        </div>
      )}
      <p role="status" className="text-lg">
        {tece ? napredek : sporocilo}
      </p>
    </div>
  );
}
