import Link from "next/link";
import { CalendarRange, CookingPot, BarChart3, CalendarDays, FileUp, Repeat, Settings, Tag, Target, TriangleAlert, Users, Wheat, type LucideIcon } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";

type Ploscica = { href: string; ikona: LucideIcon; barva: string; naslov: string; opis: string };

export default async function Admin() {
  const B = await besedila();
  await zahtevajAdmina();
  // Pastelne ploščice (modrozelena, breskev, zelena, bež).
  const ploscice: Ploscica[] = [
    { href: "/admin/cilji", ikona: Target, barva: "bg-[#e1f0f0]", naslov: B.cilji.naslov, opis: B.cilji.opis },
    { href: "/admin/uporabniki", ikona: Users, barva: "bg-[#e1f0f0]", naslov: B.admin.uporabniki, opis: B.admin.uporabnikiOpis },
    { href: "/admin/urnik", ikona: CalendarDays, barva: "bg-[#d6f0dc]", naslov: B.admin.urnik, opis: B.admin.urnikOpis },
    { href: "/admin/surovine", ikona: Wheat, barva: "bg-[#fde3d6]", naslov: B.admin.surovine, opis: B.admin.surovineOpis },
    { href: "/admin/nastavitve", ikona: Settings, barva: "bg-[#d6f0dc]", naslov: B.admin.nastavitve, opis: B.admin.nastavitveOpis },
    { href: "/admin/ceniki", ikona: Tag, barva: "bg-[#efe3d3]", naslov: B.admin.ceniki, opis: B.admin.cenikiOpis },
    { href: "/admin/promet", ikona: BarChart3, barva: "bg-[#fde3d6]", naslov: B.admin.promet, opis: B.admin.prometOpis },
    { href: "/admin/fiksne", ikona: Repeat, barva: "bg-[#e1f0f0]", naslov: B.admin.fiksne, opis: B.admin.fiksneOpis },
    { href: "/admin/cikel", ikona: CalendarRange, barva: "bg-[#e1f0f0]", naslov: B.cikel.naslov, opis: B.cikel.opis },
    { href: "/admin/oprema", ikona: CookingPot, barva: "bg-[#d6f0dc]", naslov: B.admin.oprema, opis: B.admin.opremaOpis },
    { href: "/admin/odstopanja", ikona: TriangleAlert, barva: "bg-[#efe3d3]", naslov: B.admin.odstopanja, opis: B.admin.odstopanjaOpis },
    { href: "/admin/uvoz", ikona: FileUp, barva: "bg-[#fde3d6]", naslov: B.uvoz.naslov, opis: B.uvoz.opis },
  ];
  return (
    <section className="flex flex-col gap-4">
      <h1 className="sr-only">{B.zavihki.admin}</h1>
      <div className="grid grid-cols-2 gap-3">
        {ploscice.map(({ href, ikona: Ikona, barva, naslov, opis }) => (
          <Link
            key={href}
            href={href}
            className={`${barva} flex min-h-44 flex-col justify-between gap-3 rounded-3xl p-4 text-black active:brightness-95`}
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
