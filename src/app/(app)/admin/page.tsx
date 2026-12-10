import Link from "next/link";
import { BarChart3, Repeat, Settings, Tag, Users, Wheat, type LucideIcon } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";

type Ploscica = { href: string; ikona: LucideIcon; barva: string; naslov: string; opis: string };

export default async function Admin() {
  const B = await besedila();
  await zahtevajAdmina();
  // Pastelne ploščice po vzoru taprav.si (rumena, oranžna, zelena, bež).
  const ploscice: Ploscica[] = [
    { href: "/admin/uporabniki", ikona: Users, barva: "bg-[#ffe566]", naslov: B.admin.uporabniki, opis: B.admin.uporabnikiOpis },
    { href: "/admin/surovine", ikona: Wheat, barva: "bg-[#ffa07a]", naslov: B.admin.surovine, opis: B.admin.surovineOpis },
    { href: "/admin/nastavitve", ikona: Settings, barva: "bg-[#7ee787]", naslov: B.admin.nastavitve, opis: B.admin.nastavitveOpis },
    { href: "/admin/ceniki", ikona: Tag, barva: "bg-[#d6bba5]", naslov: B.admin.ceniki, opis: B.admin.cenikiOpis },
    { href: "/admin/promet", ikona: BarChart3, barva: "bg-[#ffa07a]", naslov: B.admin.promet, opis: B.admin.prometOpis },
    { href: "/admin/fiksne", ikona: Repeat, barva: "bg-[#ffe566]", naslov: B.admin.fiksne, opis: B.admin.fiksneOpis },
  ];
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.zavihki.admin}</h1>
      <div className="grid grid-cols-2 gap-3">
        {ploscice.map(({ href, ikona: Ikona, barva, naslov, opis }) => (
          <Link
            key={href}
            href={href}
            className={`${barva} flex min-h-44 flex-col justify-between gap-3 rounded-3xl p-4 text-black active:brightness-95`}
          >
            <Ikona size={36} strokeWidth={2.25} />
            <span className="flex flex-col">
              <span className="font-display text-2xl font-extrabold leading-tight">{naslov}</span>
              <span className="text-base leading-snug text-black/70">{opis}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
