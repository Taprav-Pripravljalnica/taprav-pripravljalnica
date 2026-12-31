"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, LogOut, UserRound } from "lucide-react";
import { odjava } from "../prijava/akcije";
import { useB } from "@/components/jezik";
import { IzbiraJezika } from "@/components/izbira-jezika";
import { PotisnaObvestila } from "@/components/potisna-obvestila";

const NASLOVI: {
  predpona: string;
  ime: "plan" | "recepti" | "odpisi" | "izdaje" | "rezultati" | "narocanje" | "admin";
}[] = [
  { predpona: "/recepti", ime: "recepti" },
  { predpona: "/teden/surovine", ime: "narocanje" },
  { predpona: "/odpisi", ime: "odpisi" },
  { predpona: "/izdaje", ime: "izdaje" },
  { predpona: "/rezultati", ime: "rezultati" },
  { predpona: "/admin", ime: "admin" },
];

/** Bela glava: naslov strani levo, profil (z izbiro jezika) ali prijava desno. */
export function Glava({ prijavljen, ime }: { prijavljen: boolean; ime?: string }) {
  const B = useB();
  const pot = usePathname();
  const najden = NASLOVI.find((n) => pot.startsWith(n.predpona));
  const naslov = najden ? B.zavihki[najden.ime] : B.zavihki.plan;

  return (
    <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between gap-3 border-b border-gray-300 bg-white pr-2 pl-4 text-gray-900">
      <span className="min-w-0 truncate text-2xl font-bold">{naslov}</span>
      <div className="flex items-center gap-2">
        {prijavljen ? (
          <>
            <button
              type="button"
              popoverTarget="meni-uporabnik"
              aria-label={ime ?? B.prijava.odjava}
              className="flex min-h-14 min-w-14 items-center justify-center rounded-xl text-gray-700 active:bg-gray-100"
            >
              <UserRound size={26} aria-hidden />
            </button>
            <div
              id="meni-uporabnik"
              popover="auto"
              className="fixed inset-auto top-16 right-3 m-0 w-64 rounded-md border-2 border-gray-300 bg-white p-2"
            >
              <p className="truncate px-2 py-1 text-lg font-bold">{ime}</p>
              <div className="flex min-h-14 items-center justify-between px-2 text-lg">
                <span aria-hidden>{B.jezik.izbira}</span>
                <IzbiraJezika />
              </div>
              <PotisnaObvestila className="flex min-h-14 w-full items-center gap-2 rounded-xl px-2 text-left text-lg active:bg-gray-100" />
              <form action={odjava}>
                <button type="submit" className="flex min-h-14 w-full items-center gap-2 rounded-xl px-2 text-lg active:bg-gray-100">
                  <LogOut size={22} aria-hidden /> {B.prijava.odjava}
                </button>
              </form>
            </div>
          </>
        ) : (
          <Link
            href="/prijava"
            className="flex min-h-14 items-center gap-2 rounded-xl bg-green-700 px-4 text-base font-semibold text-white active:bg-green-800"
          >
            <LogIn size={22} /> {B.prijava.gumb}
          </Link>
        )}
      </div>
    </header>
  );
}
