"use client";

import { createContext, useContext } from "react";
import type { Jezik } from "@/lib/podatki/tipi";
import { besedilaZa } from "@/lib/slovarji";

const JezikKontekst = createContext<Jezik>("sl");

export function JezikPonudnik({ jezik, children }: { jezik: Jezik; children: React.ReactNode }) {
  return <JezikKontekst value={jezik}>{children}</JezikKontekst>;
}

/** Trenutni jezik (komponente v brskalniku). */
export function useJezik(): Jezik {
  return useContext(JezikKontekst);
}

/** Besedila vmesnika v trenutnem jeziku (komponente v brskalniku). */
export function useB() {
  return besedilaZa(useJezik());
}
