"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Lock,
  Menu,
  PackageCheck,
  Settings,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useB } from "@/components/jezik";
import { imaPravico } from "@/lib/pravice";
import type { Pravica } from "@/lib/podatki/tipi";

type Zavihek = { pot: string; ime: keyof ReturnType<typeof useB>["zavihki"]; ikona: LucideIcon; samoAdmin?: boolean; pravica?: Pravica; skrito?: boolean };

// skrito: ob startu brez gumba (PLAN.md), stran in podatki ostanejo
const ZAVIHKI: Zavihek[] = [
  { pot: "/", ime: "plan", ikona: CalendarDays },
  { pot: "/recepti", ime: "recepti", ikona: BookOpen },
  { pot: "/odpisi", ime: "odpisi", ikona: Trash2 },
  { pot: "/izdaje", ime: "izdaje", ikona: PackageCheck, pravica: "ureja_zalogo", skrito: true },
  { pot: "/rezultati", ime: "rezultati", ikona: BarChart3, pravica: "vidi_cene", skrito: true },
  { pot: "/admin", ime: "admin", ikona: Settings, samoAdmin: true },
];

const V_VRSTICI = 4;

/** Lebdeča spodnja vrstica na telefonu in tablici, stranski meni na računalniku. */
export function Navigacija({ vloga, pravice }: { vloga: "admin" | "uporabnik" | null; pravice: Pravica[] }) {
  const B = useB();
  const pot = usePathname();
  const zavihki = ZAVIHKI.filter(
    (z) => !z.skrito && (!z.samoAdmin || vloga === "admin") && (!z.pravica || (vloga !== null && imaPravico({ vloga, pravice }, z.pravica))),
  );

  // Največ 5 mest: če je zavihkov več, so zadnji pod »Več« (na računalniku so vsi v stranskem meniju).
  const vec = zavihki.length > V_VRSTICI + 1 ? zavihki.slice(V_VRSTICI) : [];

  const jeAktiven = (href: string) =>
    href === "/" ? pot === "/" || pot.startsWith("/teden") || pot.startsWith("/plan") : pot.startsWith(href);
  const vrstica = "relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-full px-1 text-center text-xs font-medium leading-tight lg:rounded-md lg:py-3 lg:text-sm";
  const barva = (aktiven: boolean) => (aktiven ? "bg-poudarek-podlaga text-poudarek" : "text-gray-600");

  const povezava = ({ pot: href, ime, ikona: Ikona }: Zavihek, razred: string) => {
    const aktiven = jeAktiven(href);
    const zaklenjen = vloga === null && href !== "/";
    return (
      <Link
        key={href}
        href={zaklenjen ? `/prijava?nazaj=${encodeURIComponent(href)}` : href}
        aria-current={aktiven ? "page" : undefined}
        aria-label={zaklenjen ? `${B.zavihki[ime]} – zahteva prijavo` : B.zavihki[ime]}
        className={`${razred} ${barva(aktiven)} ${zaklenjen ? "opacity-50" : ""}`}
      >
        <Ikona size={24} strokeWidth={aktiven ? 2 : 1.75} aria-hidden />
        <span>{B.zavihki[ime]}</span>
        {zaklenjen && <Lock size={14} className="absolute top-1 right-1" aria-hidden />}
      </Link>
    );
  };

  return (
    <>
      <nav
        className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-20 flex gap-1 rounded-full border border-gray-300 bg-white p-1 shadow-lg
                   lg:inset-y-0 lg:right-auto lg:bottom-0 lg:left-0 lg:w-28 lg:flex-col lg:rounded-none lg:border-0 lg:border-r lg:px-2 lg:py-4 lg:shadow-none"
      >
        {zavihki.map((z) =>
          povezava(
            z,
            `${vrstica} min-w-0 flex-1 lg:flex-none ${vec.includes(z) ? "max-lg:hidden" : ""} ${z.pot === "/admin" ? "lg:mt-auto" : ""}`,
          ),
        )}
        {vec.length > 0 && (
          <button
            type="button"
            popoverTarget="meni-vec"
            aria-label={B.zavihki.vec}
            className={`${vrstica} min-w-0 flex-1 lg:hidden ${barva(vec.some((z) => jeAktiven(z.pot)))}`}
          >
            <Menu size={24} strokeWidth={1.75} aria-hidden />
            <span>{B.zavihki.vec}</span>
          </button>
        )}
      </nav>
      {vec.length > 0 && (
        // key: po preklopu strani se meni zapre
        <div
          key={pot}
          id="meni-vec"
          popover="auto"
          className="fixed inset-auto right-3 bottom-[calc(env(safe-area-inset-bottom)+5rem)] m-0 w-48 rounded-md border border-gray-300 bg-white p-1 shadow-lg"
        >
          <div className="flex flex-col gap-1">
            {vec.map((z) => povezava(z, "relative flex min-h-14 items-center gap-3 rounded-md px-3 text-lg"))}
          </div>
        </div>
      )}
    </>
  );
}
