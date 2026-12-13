"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Lock,
  PackageCheck,
  Settings,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useB } from "@/components/jezik";
import { imaPravico } from "@/lib/pravice";
import type { Pravica } from "@/lib/podatki/tipi";

type Zavihek = { pot: string; ime: keyof ReturnType<typeof useB>["zavihki"]; ikona: LucideIcon; samoAdmin?: boolean; pravica?: Pravica };

const ZAVIHKI: Zavihek[] = [
  { pot: "/", ime: "plan", ikona: CalendarDays },
  { pot: "/moje-naloge", ime: "mojeNaloge", ikona: ClipboardList },
  { pot: "/recepti", ime: "recepti", ikona: BookOpen },
  { pot: "/odpisi", ime: "odpisi", ikona: Trash2 },
  { pot: "/izdaje", ime: "izdaje", ikona: PackageCheck, pravica: "ureja_zalogo" },
  { pot: "/rezultati", ime: "rezultati", ikona: BarChart3 },
  { pot: "/admin", ime: "admin", ikona: Settings, samoAdmin: true },
];

/** Spodnja vrstica na telefonu, stranski meni na tablici/računalniku. */
export function Navigacija({ vloga, pravice }: { vloga: "admin" | "uporabnik" | null; pravice: Pravica[] }) {
  const B = useB();
  const pot = usePathname();
  const zavihki = ZAVIHKI.filter(
    (z) => (!z.samoAdmin || vloga === "admin") && (!z.pravica || (vloga !== null && imaPravico({ vloga, pravice }, z.pravica))),
  );

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-gray-300 bg-white pb-[env(safe-area-inset-bottom)]
                 md:inset-x-auto md:inset-y-0 md:left-0 md:w-28 md:flex-col md:gap-1 md:border-t-0 md:border-r md:px-2 md:py-4"
    >
      {zavihki.map(({ pot: href, ime, ikona: Ikona }) => {
        const aktiven = href === "/" ? pot === "/" || pot.startsWith("/teden") || pot.startsWith("/plan") : pot.startsWith(href);
        const zaklenjen = vloga === null && href !== "/";
        return (
          <Link
            key={href}
            href={zaklenjen ? `/prijava?nazaj=${encodeURIComponent(href)}` : href}
            aria-current={aktiven ? "page" : undefined}
            className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 px-1 text-center text-xs font-medium leading-tight md:flex-none md:rounded-md md:py-3 md:text-sm
              ${aktiven ? "bg-poudarek-podlaga text-poudarek" : "text-gray-600"} ${href === "/admin" ? "md:mt-auto" : ""} ${zaklenjen ? "opacity-50" : ""}`}
          >
            <Ikona size={24} strokeWidth={aktiven ? 2 : 1.75} />
            <span>{B.zavihki[ime]}</span>
            {zaklenjen && <Lock size={14} className="absolute top-2 right-2" aria-label="zahteva prijavo" />}
          </Link>
        );
      })}
    </nav>
  );
}
