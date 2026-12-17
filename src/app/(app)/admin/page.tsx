import Link from "next/link";
import { CalendarRange, CookingPot, BarChart3, ShoppingCart, Scale, Activity, CalendarDays, FileUp, Repeat, Settings, Tag, Target, TriangleAlert, Users, Wheat, type LucideIcon } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";

type Ploscica = { href: string; ikona: LucideIcon; naslov: string; opis: string };

export default async function Admin() {
  const B = await besedila();
  await zahtevajAdmina();
  const ploscice: Ploscica[] = [
    { href: "/admin/cilji", ikona: Target, naslov: B.cilji.naslov, opis: B.cilji.opis },
    { href: "/admin/uporabniki", ikona: Users, naslov: B.admin.uporabniki, opis: B.admin.uporabnikiOpis },
    { href: "/admin/urnik", ikona: CalendarDays, naslov: B.admin.urnik, opis: B.admin.urnikOpis },
    { href: "/admin/surovine", ikona: Wheat, naslov: B.admin.surovine, opis: B.admin.surovineOpis },
    { href: "/admin/nastavitve", ikona: Settings, naslov: B.admin.nastavitve, opis: B.admin.nastavitveOpis },
    { href: "/admin/ceniki", ikona: Tag, naslov: B.admin.ceniki, opis: B.admin.cenikiOpis },
    { href: "/admin/promet", ikona: BarChart3, naslov: B.admin.promet, opis: B.admin.prometOpis },
    { href: "/admin/fiksne", ikona: Repeat, naslov: B.admin.fiksne, opis: B.admin.fiksneOpis },
    { href: "/admin/cikel", ikona: CalendarRange, naslov: B.cikel.naslov, opis: B.cikel.opis },
    { href: "/admin/oprema", ikona: CookingPot, naslov: B.admin.oprema, opis: B.admin.opremaOpis },
    { href: "/admin/odstopanja", ikona: TriangleAlert, naslov: B.admin.odstopanja, opis: B.admin.odstopanjaOpis },
    { href: "/admin/uvoz", ikona: FileUp, naslov: B.uvoz.naslov, opis: B.uvoz.opis },
    { href: "/admin/prodaja", ikona: ShoppingCart, naslov: B.prodaja.naslov, opis: B.prodaja.opis },
    { href: "/admin/poraba", ikona: Activity, naslov: B.poraba.naslov, opis: B.poraba.opis },
    { href: "/admin/rvc", ikona: Scale, naslov: B.rvc.naslov, opis: B.rvc.opis },
  ];
  return (
    <section className="flex flex-col gap-4">
      <h1 className="sr-only">{B.zavihki.admin}</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 2xl:grid-cols-5">
        {ploscice.map(({ href, ikona: Ikona, naslov, opis }) => (
          <Link
            key={href}
            href={href}
            className="flex min-h-44 flex-col lg:min-h-36 justify-between gap-3 rounded-3xl bg-green-100 p-4 text-black active:brightness-95"
          >
            <Ikona size={36} strokeWidth={2.25} />
            <span className="flex flex-col">
              <span className="font-display text-2xl font-semibold leading-tight">{naslov}</span>
              <span className="text-base leading-snug text-black/70">{opis}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
