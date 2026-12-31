import Link from "next/link";
import { CalendarRange, CookingPot, BarChart3, CalendarDays, FileUp, Repeat, Settings, Tag, Target, TriangleAlert, Users, Wheat, type LucideIcon } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";

type Ploscica = { href: string; ikona: LucideIcon; naslov: string; opis: string; skrito?: boolean };

export default async function Admin() {
  const B = await besedila();
  await zahtevajAdmina();
  // skrito: po poenostavitvi brez ploščice (PLAN.md), stran in podatki ostanejo
  const ploscice: Ploscica[] = [
    { href: "/admin/uporabniki", ikona: Users, naslov: B.admin.uporabniki, opis: B.admin.uporabnikiOpis },
    { href: "/admin/cilji", ikona: Target, naslov: B.cilji.naslov, opis: B.cilji.opis, skrito: true },
    { href: "/admin/urnik", ikona: CalendarDays, naslov: B.admin.urnik, opis: B.admin.urnikOpis, skrito: true },
    { href: "/admin/surovine", ikona: Wheat, naslov: B.admin.surovine, opis: B.admin.surovineOpis, skrito: true },
    { href: "/admin/nastavitve", ikona: Settings, naslov: B.admin.nastavitve, opis: B.admin.nastavitveOpis, skrito: true },
    { href: "/admin/ceniki", ikona: Tag, naslov: B.admin.ceniki, opis: B.admin.cenikiOpis, skrito: true },
    { href: "/admin/promet", ikona: BarChart3, naslov: B.admin.promet, opis: B.admin.prometOpis, skrito: true },
    { href: "/admin/fiksne", ikona: Repeat, naslov: B.admin.fiksne, opis: B.admin.fiksneOpis, skrito: true },
    { href: "/admin/cikel", ikona: CalendarRange, naslov: B.cikel.naslov, opis: B.cikel.opis, skrito: true },
    { href: "/admin/oprema", ikona: CookingPot, naslov: B.admin.oprema, opis: B.admin.opremaOpis, skrito: true },
    { href: "/admin/odstopanja", ikona: TriangleAlert, naslov: B.admin.odstopanja, opis: B.admin.odstopanjaOpis, skrito: true },
    { href: "/admin/uvoz", ikona: FileUp, naslov: B.uvoz.naslov, opis: B.uvoz.opis, skrito: true },
  ];
  return (
    <section className="flex flex-col gap-4">
      <h1 className="sr-only">{B.zavihki.admin}</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
        {ploscice.filter((p) => !p.skrito).map(({ href, ikona: Ikona, naslov, opis }) => (
          <Link
            key={href}
            href={href}
            className="flex flex-col gap-3 rounded-md border border-gray-300 bg-white p-4 active:bg-gray-100 lg:hover:border-green-400"
          >
            <span className="flex size-10 items-center justify-center rounded-md bg-green-50 text-green-800">
              <Ikona size={22} aria-hidden />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-xl leading-tight font-semibold">{naslov}</span>
              <span className="text-base leading-snug text-gray-600">{opis}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
