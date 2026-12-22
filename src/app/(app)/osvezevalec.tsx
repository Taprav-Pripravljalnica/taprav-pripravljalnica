"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const CELA_MS = 5 * 60_000;

/**
 * Vsakih nekaj sekund vpraša za kratek podpis stanja plana in osveži zaslon samo, če se je spremenil
 * (da vsi takoj vidijo, kdo je kaj prevzel). Cela stran se osveži tudi vsakih 5 minut in ob spremembi
 * datuma (opozorila so odvisna od ure). Primerja s podpisom, s katerim je bila stran izrisana, zato stara
 * stran (npr. po »nazaj«) ne ostane. Skrit zavihek ne sprašuje; ob vrnitvi takoj preveri.
 */
export function Osvezevalec({ podpis: izris, sekund = 10 }: { podpis: string; sekund?: number }) {
  const router = useRouter();
  // podpis stanja, ki ga kaže trenutni zaslon (pride s strežnika skupaj s stranjo)
  const kazano = useRef(izris);
  useEffect(() => {
    kazano.current = izris;
  }, [izris]);
  useEffect(() => {
    let zadnja = Date.now();
    let dan = new Date().toDateString();
    let tece = false;
    const osvezi = () => {
      zadnja = Date.now();
      dan = new Date().toDateString();
      router.refresh();
    };
    const preveri = async () => {
      if (document.visibilityState !== "visible" || tece) return;
      tece = true;
      try {
        const od = new URLSearchParams(location.search).get("od");
        const odg = await fetch(`/api/plan-podpis${od ? `?od=${encodeURIComponent(od)}` : ""}`, { cache: "no-store" });
        if (!odg.ok) return;
        const novi = await odg.text();
        // 5 s zadržek: dokler osvežitev teče, se ne sproži še ena
        const spremenjen = novi !== kazano.current && Date.now() - zadnja > 5000;
        if (spremenjen || Date.now() - zadnja > CELA_MS || new Date().toDateString() !== dan) osvezi();
      } catch {
        // brez povezave: poskusi naslednjič
      } finally {
        tece = false;
      }
    };
    void preveri();
    const t = setInterval(preveri, sekund * 1000);
    document.addEventListener("visibilitychange", preveri);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", preveri);
    };
  }, [router, sekund]);
  return null;
}
