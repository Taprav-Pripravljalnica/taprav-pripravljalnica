"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { stanjeIzDnevnika, type Dogodek, type DogodekVsebina } from "@/lib/izvedba";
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
    localStorage.setItem(kljuc, JSON.stringify(shranjeno));
  }, [kljuc, shranjeno]);

  // --- Pošiljanje -------------------------------------------------------------
  const [povezava, setPovezava] = useState(true);
  const posiljam = useRef(false);

  const poslji = useCallback(async () => {
    if (posiljam.current) return;
    const neposlani = ref.current.dnevnik.filter((d) => !ref.current.poslani.includes(d.id));
    if (!neposlani.length) return;
    posiljam.current = true;
    try {
      const r = await posljiDogodke(izvedbaId, neposlani);
      if (r.ok) {
        setShranjeno((s) => ({ ...s, poslani: [...s.poslani, ...neposlani.map((d) => d.id)] }));
        setPovezava(true);
      }
    } catch {
      setPovezava(false);
    } finally {
      posiljam.current = false;
    }
  }, [izvedbaId]);

  useEffect(() => {
    const t = setInterval(poslji, 5000);
    window.addEventListener("online", poslji);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", poslji);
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
      localStorage.setItem(kljuc, JSON.stringify(ref.current));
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
      setTimeout(poslji, 0);
    },
    [poslji, zamik],
  );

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
  const neposlanih = shranjeno.dnevnik.length - shranjeno.poslani.filter((id) => shranjeno.dnevnik.some((d) => d.id === id)).length;

  return {
    stanje,
    zdaj,
    zamik,
    dodaj,
    timerji: shranjeno.timerji,
    nastaviTimer,
    povezava,
    neposlanih,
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
