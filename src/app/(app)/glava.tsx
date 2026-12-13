"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, UserRound } from "lucide-react";
import { odjava } from "../prijava/akcije";
import { useB } from "@/components/jezik";
import { IzbiraJezika } from "@/components/izbira-jezika";

const NASLOVI: { predpona: string; ime: "plan" | "mojeNaloge" | "recepti" | "odpisi" | "izdaje" | "rezultati" | "admin" }[] = [
  { predpona: "/moje-naloge", ime: "mojeNaloge" },
  { predpona: "/recepti", ime: "recepti" },
  { predpona: "/odpisi", ime: "odpisi" },
  { predpona: "/izdaje", ime: "izdaje" },
  { predpona: "/rezultati", ime: "rezultati" },
  { predpona: "/admin", ime: "admin" },
];

/** Bela glava: naslov strani levo, jezik in profil desno. */
export function Glava({ prijavljen, ime }: { prijavljen: boolean; ime?: string }) {
  const B = useB();
  const pot = usePathname();
  const najden = NASLOVI.find((n) => pot.startsWith(n.predpona));
  const naslov = najden ? B.zavihki[najden.ime] : B.zavihki.plan;

  return (
    <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between gap-3 border-b border-gray-300 bg-white px-4 text-gray-900">
      <span className="min-w-0 truncate text-[1.375rem] font-extrabold lg:text-2xl">{naslov}</span>
      <div className="flex items-center gap-2">
        <IzbiraJezika temno={false} />
        {prijavljen ? (
          <form action={odjava}>
            <button
              type="submit"
              aria-label={`${B.prijava.odjava} (${ime ?? ""})`}
              className="flex min-h-14 min-w-10 items-center justify-center rounded-xl text-gray-700 active:bg-gray-100"
            >
              <UserRound size={26} />
            </button>
          </form>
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
