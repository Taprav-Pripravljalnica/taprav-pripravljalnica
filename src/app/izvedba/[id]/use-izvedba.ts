"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { stanjeIzDnevnika, type Dogodek, type DogodekVsebina } from "@/lib/izvedba";
import { kajPoslati, lahkoPocistim } from "@/lib/izvedba-posiljanje";
import { posljiDogodke } from "../akcije";

// Stanje izvedbe na napravi. Vsak dogodek se najprej shrani v napravo
// (localStorage), nato pošlje strežniku. Če povezave ni, izvedba teče naprej,
// dogodki pa se pošljejo, ko se povezava vrne.

interface Shranjeno {
  dnevnik: Dogodek[];
  poslani: string[];
  timerji: Record<string, number>;
}

/** UUID tudi brez HTTPS (randomUUID deluje samo na varni povezavi). */
function novId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Poln prostor ali zasebni način ne smeta ustaviti dela: dogodki so tudi v pomnilniku in na strežniku. */
function shrani(kljuc: string, s: Shranjeno) {
  try {
    if (lahkoPocistim(s.dnevnik, s.poslani)) localStorage.removeItem(kljuc);
    else localStorage.setItem(kljuc, JSON.stringify(s));
  } catch {
    /* naprej brez shranjevanja na napravo */
  }
}

function preberi(kljuc: string): Shranjeno | null {
  try {
    const s = localStorage.getItem(kljuc);
    return s ? (JSON.parse(s) as Shranjeno) : null;
  } catch {
    return null;
  }
}

export function useIzvedba(izvedbaId: string, zacetek: number, streznikDnevnik: Dogodek[], casStreznika: number) {
  const kljuc = `izvedba:${izvedbaId}`;
  // Razlika med uro strežnika in uro naprave (izmerjena ob odprtju strani).
  const [zamik] = useState(() => casStreznika - Date.now());

  const [shranjeno, setShranjeno] = useState<Shranjeno>(() => {
    const lokalno = typeof window !== "undefined" ? preberi(kljuc) : null;
    const poId = new Map<string, Dogodek>();
    for (const d of [...streznikDnevnik, ...(lokalno?.dnevnik ?? [])]) poId.set(d.id, d);
    return {
      dnevnik: [...poId.values()].sort((a, b) => a.zapSt - b.zapSt),
      poslani: [...new Set([...(lokalno?.poslani ?? []), ...streznikDnevnik.map((d) => d.id)])],
      timerji: lokalno?.timerji ?? {},
    };
  });

  const ref = useRef(shranjeno);
  useEffect(() => {
    ref.current = shranjeno;
    shrani(kljuc, shranjeno);
  }, [kljuc, shranjeno]);

  // Stare končane ali preklicane izvedbe, ki jih ima strežnik v celoti, se počistijo.
  useEffect(() => {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (!k?.startsWith("izvedba:") || k === kljuc) continue;
        const o = preberi(k);
        if (o && Array.isArray(o.dnevnik) && Array.isArray(o.poslani) && lahkoPocistim(o.dnevnik, o.poslani)) localStorage.removeItem(k);
      }
    } catch {
      /* ni dostopa do shrambe */
    }
  }, [kljuc]);

  // --- Pošiljanje -------------------------------------------------------------
  const [povezava, setPovezava] = useState(true);
  const posiljam = useRef(false);
  // Pošiljka, ki jo je strežnik zavrnil: sporočilo in podpis (seznam id-jev); ne ponavlja se do pritiska ali novega dogodka.
  const [zavrnjeno, setZavrnjeno] = useState<{ napaka: string; podpis: string } | null>(null);
  const zavrnjenoRef = useRef<string | null>(null);

  const poslji = useCallback(
    async (naSilo = false) => {
      if (posiljam.current) return;
      const { neposlani, podpis } = kajPoslati(ref.current.dnevnik, ref.current.poslani, zavrnjenoRef.current, naSilo === true);
      if (!neposlani.length) return;
      posiljam.current = true;
      try {
        const r = await posljiDogodke(izvedbaId, neposlani);
        setPovezava(true);
        if (r.ok) {
          zavrnjenoRef.current = null;
          setZavrnjeno(null);
          setShranjeno((s) => ({ ...s, poslani: [...s.poslani, ...neposlani.map((d) => d.id)] }));
        } else {
          zavrnjenoRef.current = podpis;
          setZavrnjeno({ napaka: r.napaka, podpis });
        }
      } catch {
        setPovezava(false);
      } finally {
        posiljam.current = false;
      }
    },
    [izvedbaId],
  );
  const poskusiZnova = useCallback(() => void poslji(true), [poslji]);

  useEffect(() => {
    const naCasu = () => void poslji();
    const t = setInterval(naCasu, 5000);
    window.addEventListener("online", naCasu);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", naCasu);
    };
  }, [poslji]);

  // --- Odhod z zaslona: čas se ustavi (premor), naloga ostane v teku. Čakanje teče naprej. ---
  const odlozenOdhod = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    clearTimeout(odlozenOdhod.current); // ponovni zagon učinka (npr. strogi način), ne pravi odhod
    const premor = () => {
      const s = ref.current;
      const st = stanjeIzDnevnika(zacetek, s.dnevnik);
      if (st.vPavzi || !["priprava", "delo", "zakljucek"].includes(st.status)) return;
      const d = { vrsta: "pavza", tip: "pavza", id: novId(), zapSt: s.dnevnik.reduce((m, x) => Math.max(m, x.zapSt), 0) + 1, cas: Date.now() + zamik } as Dogodek;
      ref.current = { ...s, dnevnik: [...s.dnevnik, d] };
      // Komponente morda ni več, zato ročno shranimo in pošljemo (strežnik podvojene ID-je ignorira).
      shrani(kljuc, ref.current);
      void poslji();
    };
    window.addEventListener("pagehide", premor);
    return () => {
      window.removeEventListener("pagehide", premor);
      odlozenOdhod.current = setTimeout(premor, 0);
    };
  }, [kljuc, zacetek, zamik, poslji]);

  // --- Ura ----------------------------------------------------------------------
  const [zdaj, setZdaj] = useState(() => Date.now() + zamik);
  useEffect(() => {
    const t = setInterval(() => setZdaj(Date.now() + zamik), 1000);
    return () => clearInterval(t);
  }, [zamik]);

  // --- Dejanja ------------------------------------------------------------------
  const dodaj = useCallback(
    (...vsebine: DogodekVsebina[]) => {
      setShranjeno((s) => {
        let zap = s.dnevnik.reduce((m, d) => Math.max(m, d.zapSt), 0);
        const cas = Date.now() + zamik;
        const novi = vsebine.map((v) => ({ ...v, id: novId(), zapSt: ++zap, cas }) as Dogodek);
        const nov = { ...s, dnevnik: [...s.dnevnik, ...novi] };
        ref.current = nov;
        return nov;
      });
      setZdaj(Date.now() + zamik);
      setTimeout(() => void poslji(), 0);
    },
    [poslji, zamik],
  );

  // »Ne« na »Si ves čas delal?«: premor od zadnjega pritiska (strežnik začetek vzame iz svojega zadnjega dogodka).
  const premorZaNazaj = useCallback(() => {
    setShranjeno((s) => {
      const d = {
        vrsta: "pavza",
        tip: "pavza",
        zaNazaj: true,
        id: novId(),
        zapSt: s.dnevnik.reduce((m, x) => Math.max(m, x.zapSt), 0) + 1,
        cas: s.dnevnik.reduce((m, x) => Math.max(m, x.cas), zacetek),
      } as Dogodek;
      const nov = { ...s, dnevnik: [...s.dnevnik, d] };
      ref.current = nov;
      return nov;
    });
    setTimeout(() => void poslji(), 0);
  }, [poslji, zacetek]);

  const nastaviTimer = useCallback(
    (k: string, zacetekMs: number | null) => {
      setShranjeno((s) => {
        const timerji = { ...s.timerji };
        if (zacetekMs === null) delete timerji[k];
        else timerji[k] = zacetekMs;
        return { ...s, timerji };
      });
    },
    [],
  );

  const stanje = useMemo(() => stanjeIzDnevnika(zacetek, shranjeno.dnevnik), [zacetek, shranjeno.dnevnik]);
  const zadnjiPritisk = useMemo(() => shranjeno.dnevnik.reduce((m, d) => Math.max(m, d.cas), zacetek), [zacetek, shranjeno.dnevnik]);
  const neposlanih = shranjeno.dnevnik.length - shranjeno.poslani.filter((id) => shranjeno.dnevnik.some((d) => d.id === id)).length;

  return {
    stanje,
    zdaj,
    zamik,
    dodaj,
    premorZaNazaj,
    zadnjiPritisk,
    timerji: shranjeno.timerji,
    nastaviTimer,
    povezava,
    neposlanih,
    zavrnjeno: zavrnjeno?.napaka ?? null,
    poskusiZnova,
  };
}

export type Izvedba = ReturnType<typeof useIzvedba>;

/** Zaslon ne ugasne, dokler je ta komponenta odprta (če naprava to podpira). */
export function useBudenZaslon(aktivno: boolean) {
  useEffect(() => {
    if (!aktivno || !("wakeLock" in navigator)) return;
    let zaklep: WakeLockSentinel | null = null;
    let konec = false;
    const zahtevaj = async () => {
      try {
        zaklep = await navigator.wakeLock.request("screen");
        if (konec) zaklep.release();
      } catch {
        /* npr. brez HTTPS ali varčevanje z baterijo */
      }
    };
    const obVidnosti = () => {
      if (document.visibilityState === "visible") zahtevaj();
    };
    zahtevaj();
    document.addEventListener("visibilitychange", obVidnosti);
    return () => {
      konec = true;
      document.removeEventListener("visibilitychange", obVidnosti);
      zaklep?.release().catch(() => {});
    };
  }, [aktivno]);
}
