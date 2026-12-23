import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { danes, dodajDni, veljavenDatum, zacetekTedna } from "@/lib/datum";
import { zahtevajPrijavo } from "@/lib/seja";
import { pripraviTeden } from "@/lib/seznam-streznik";
import { redirect } from "next/navigation";
import { SeznamSurovin } from "./seznam";

// Tedenski seznam surovin: potrebno za plan tedna, zaloga, naročilo po pakiranjih in potrditev plana.
export default async function SeznamTedna({ searchParams }: PageProps<"/teden/surovine">) {
  const B = await besedila();
  const u = await zahtevajPrijavo("/teden/surovine");
  const { od } = await searchParams;
  const dan = danes();
  const pon = zacetekTedna(veljavenDatum(od) ? od : dan);
  const d = await pripraviTeden(u, pon);
  if (!d) redirect("/");

  const fmt = (x: string) => new Intl.DateTimeFormat("sl-SI", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${x}T12:00:00Z`));
  const puscica = "flex h-14 w-14 items-center justify-center rounded-xl bg-gray-200 active:bg-gray-300 print:hidden";
  return (
    <section className="flex flex-col gap-4">
      {/* naslov in povezave v eni vrstici, menjava tedna pod njimi (kot na planu) */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-2xl font-bold">{B.seznam.naslov}</h1>
        <div className="flex gap-x-4 text-lg print:hidden *:flex *:min-h-14 *:items-center lg:*:min-h-11">
          {d.smePrejeti && (
            <Link href="/inventura" className="text-green-900 underline">{B.zaloga.inventura}</Link>
          )}
          <Link href={`/?od=${pon}`} className="text-green-900 underline">{B.seznam.nazajNaPlan}</Link>
        </div>
      </div>
      <div className="flex items-center justify-center gap-4">
        <Link href={`/teden/surovine?od=${dodajDni(pon, -7)}`} aria-label={B.plan.prejsnjiTeden} className={puscica}>
          <ChevronLeft size={30} />
        </Link>
        <span className="text-xl font-bold">{B.plan.tedenNaslov(fmt(pon), fmt(dodajDni(pon, 6)))}</span>
        <Link href={`/teden/surovine?od=${dodajDni(pon, 7)}`} aria-label={B.plan.naslednjiTeden} className={puscica}>
          <ChevronRight size={30} />
        </Link>
      </div>
      <SeznamSurovin key={`${pon}:${d.potrditve[0]?.id ?? ""}:${d.vrstice.map((v) => `${v.kljuc}${v.zaloga}`).join()}`} podatki={d} />
    </section>
  );
}
