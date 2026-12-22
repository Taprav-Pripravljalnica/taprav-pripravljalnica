"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const CELA_MS = 5 * 60_000;

/**
 * Vsakih nekaj sekund vpraša za kratek podpis stanja plana in osveži zaslon samo, če se je spremenil
 * (da vsi takoj vidijo, kdo je kaj prevzel). Cela stran se osveži tudi vsakih 5 minut in ob spremembi
 * datuma (opozorila so odvisna od ure). Skrit zavihek ne sprašuje; ob vrnitvi takoj preveri.
 */
export function Osvezevalec({ sekund = 10 }: { sekund?: number }) {
  const router = useRouter();
  useEffect(() => {
    let podpis: string | null = null;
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
        const spremenjen = podpis !== null && novi !== podpis;
        podpis = novi;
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
