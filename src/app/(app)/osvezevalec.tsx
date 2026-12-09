"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Vsakih nekaj sekund osveži podatke na zaslonu, da vsi takoj vidijo,
 * kdo je kaj prevzel. (Ko bo povezan Supabase, se lahko zamenja z Realtime.)
 */
export function Osvezevalec({ sekund = 10 }: { sekund?: number }) {
  const router = useRouter();
  useEffect(() => {
    const osvezi = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const t = setInterval(osvezi, sekund * 1000);
    document.addEventListener("visibilitychange", osvezi);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", osvezi);
    };
  }, [router, sekund]);
  return null;
}
