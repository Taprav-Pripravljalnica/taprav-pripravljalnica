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
  if (!d) redirect("/teden");

  const fmt = (x: string) => new Intl.DateTimeFormat("sl-SI", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${x}T12:00:00Z`));
  const puscica = "flex h-10 w-11 items-center justify-center rounded-xl bg-gray-200 active:bg-gray-300";
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={`/teden/surovine?od=${dodajDni(pon, -7)}`} aria-label={B.plan.prejsnjiTeden} className={puscica}>
          <ChevronLeft size={30} />
        </Link>
        <div className="flex flex-col items-center">
          <h1 className="text-center text-2xl font-bold">{B.seznam.naslov}</h1>
          <span className="text-lg">{B.plan.tedenNaslov(fmt(pon), fmt(dodajDni(pon, 6)))}</span>
          <Link href={`/teden?od=${pon}`} className="text-lg text-green-900 underline">{B.seznam.nazajNaPlan}</Link>
        </div>
        <Link href={`/teden/surovine?od=${dodajDni(pon, 7)}`} aria-label={B.plan.naslednjiTeden} className={puscica}>
          <ChevronRight size={30} />
        </Link>
      </div>
      {d.smePrejeti && (
        <Link href="/inventura" className="self-start text-lg text-green-900 underline">{B.zaloga.inventura}</Link>
      )}
      <SeznamSurovin key={`${pon}:${d.potrditve[0]?.id ?? ""}:${d.vrstice.map((v) => `${v.kljuc}${v.zaloga}`).join()}`} podatki={d} />
    </section>
  );
}
