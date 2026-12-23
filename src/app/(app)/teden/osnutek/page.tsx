import Link from "next/link";
import { redirect } from "next/navigation";
import { besedila } from "@/lib/jezik";
import { danes, dodajDni, veljavenDatum, zacetekTedna } from "@/lib/datum";
import { zahtevajAdmina } from "@/lib/seja";
import { vJeziku } from "@/lib/prevod-streznik";
import { pogledOsnutka } from "@/lib/osnutek-streznik";
import { Osnutek } from "./osnutek";

// Osnutek plana (samo admin). Zaposleni ga ne vidijo, dokler ni potrjen.
export default async function OsnutekStran({ searchParams }: PageProps<"/teden/osnutek">) {
  const B = await besedila();
  const u = await zahtevajAdmina();
  const { od } = await searchParams;
  const ta = zacetekTedna(danes());
  const pon = zacetekTedna(veljavenDatum(od) ? od : ta);
  if (pon !== ta && pon !== dodajDni(ta, 7)) redirect("/");
  const podatki = await pogledOsnutka(u, pon, vJeziku);

  const fmt = (x: string) => new Intl.DateTimeFormat("sl-SI", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${x}T12:00:00Z`));
  const zavihek = "flex min-h-14 items-center border-b-2 px-4 text-lg font-bold";
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-2xl font-bold">{B.osnutek.naslov}</h1>
        <Link href={`/?od=${pon}`} className="flex min-h-14 items-center text-lg text-green-900 underline lg:min-h-11">{B.seznam.nazajNaPlan}</Link>
      </div>
      <div className="flex justify-center border-b border-gray-300 bg-transparent">
        {[ta, dodajDni(ta, 7)].map((t) => (
          <Link key={t} href={`/teden/osnutek?od=${t}`} className={`${zavihek} ${t === pon ? "border-green-800 text-green-900" : "border-transparent text-gray-600"}`}>
            {B.plan.tedenNaslov(fmt(t), fmt(dodajDni(t, 6)))}
          </Link>
        ))}
      </div>
      <Osnutek key={pon} podatki={podatki} />
      {pon !== ta && (
        <Link href="/teden/naslednji" className="flex min-h-14 items-center justify-center rounded-xl border-2 border-green-800 px-4 text-lg font-bold text-green-900">
          {B.naslednji.nazaj}
        </Link>
      )}
    </section>
  );
}
