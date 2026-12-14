import { vJeziku } from "@/lib/prevod-streznik";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { danes, dodajDni, imeDneva, veljavenDatum, zacetekTedna } from "@/lib/datum";
import { podatki } from "@/lib/podatki";
import { zagotoviFiksne } from "@/lib/plan-streznik";
import { zLastniki } from "@/lib/vloge-streznik";
import { povzetekKolicine } from "@/lib/povzetek-kolicine";
import { trenutniUporabnik } from "@/lib/seja";
import { imaPravico } from "@/lib/pravice";
import { Osvezevalec } from "../osvezevalec";
import { PogledPlana } from "../pogled-plana";
import { TedenPlan, type NalogaVTednu } from "./teden-plan";

// Tedenski plan (pon–ned). Viden vsem; admin naloge premika z »drag and drop«.
// Pretekli tedni so na voljo za pregled (Dopolnilo 1 – nič se ne briše).
export default async function Teden({ searchParams }: PageProps<"/teden">) {
  const B = await besedila();
  const u = await trenutniUporabnik();
  const { od } = await searchParams;
  const dan = danes();
  const pon = zacetekTedna(veljavenDatum(od) ? od : dan);
  const ned = dodajDni(pon, 6);
  await zagotoviFiksne(u, pon, ned, dan);

  const p = await podatki();
  const naloge = await zLastniki(await p.planNaloge(pon, ned));
  const recepti = new Map(
    await Promise.all(
      [...new Set(naloge.map((n) => n.receptId).filter((x): x is string => !!x))].map(
        async (id) => {
          const r = await p.receptPoId(id);
          return [id, r ? await vJeziku(r) : null] as const;
        },
      ),
    ),
  );

  const dnevi = Array.from({ length: 7 }, (_, i) => dodajDni(pon, i)).map((datum) => ({
    datum,
    ime: imeDneva(datum, true, B.locale),
    preteklo: datum < dan,
    danes: datum === dan,
    naloge: naloge
      .filter((n) => n.datum === datum)
      .map(
        (n): NalogaVTednu => ({
          id: n.id,
          ime: (n.receptId ? recepti.get(n.receptId)?.ime : null) ?? n.receptIme ?? n.besedilo ?? "",
          recept: !!n.receptId,
          kolicina: n.receptId && n.narocilo && recepti.get(n.receptId) ? povzetekKolicine(recepti.get(n.receptId)!, n.narocilo) : null,
          opomba: n.opomba,
          status: n.status,
          oseba: n.status === "koncano" ? n.koncalIme : (n.prevzelIme ?? n.zaVlogo ?? null),
          fiksna: !!n.fiksnaNalogaId,
        }),
      ),
  }));

  const fmt = (d: string) => new Intl.DateTimeFormat("sl-SI", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const puscica = "flex h-14 w-14 items-center justify-center rounded-xl bg-gray-200 active:bg-gray-300";
  const jeTaTeden = pon === zacetekTedna(dan);

  return (
    <section className="flex flex-col gap-4">
      <Osvezevalec />
      <PogledPlana aktiven="teden" />
      <div className="flex items-center justify-center gap-4">
        <Link href={`/teden?od=${dodajDni(pon, -7)}`} aria-label={B.plan.prejsnjiTeden} className={puscica}>
          <ChevronLeft size={30} />
        </Link>
        <div className="flex flex-col items-center">
          <h1 className="text-center text-2xl font-bold">{B.plan.tedenNaslov(fmt(pon), fmt(ned))}</h1>
          {!jeTaTeden && (
            <Link href="/teden" className="text-lg text-green-900 underline">
              {B.plan.taTedenGumb}
            </Link>
          )}
        </div>
        <Link href={`/teden?od=${dodajDni(pon, 7)}`} aria-label={B.plan.naslednjiTeden} className={puscica}>
          <ChevronRight size={30} />
        </Link>
      </div>
      {u?.vloga === "admin" && (
        <Link href="/teden/naslednji" className="flex min-h-14 items-center justify-center rounded-xl bg-green-800 px-4 text-lg font-bold text-white">
          {B.naslednji.naslov}
        </Link>
      )}
      {u?.vloga === "admin" && jeTaTeden && (
        <Link
          href={`/teden/osnutek?od=${pon}`}
          className="flex min-h-14 items-center justify-center rounded-xl border-2 border-green-800 px-4 text-lg font-bold text-green-900"
        >
          {B.osnutek.naslov}
        </Link>
      )}
      {(imaPravico(u, "potrdi_plan") || imaPravico(u, "ureja_zalogo")) && (
        <Link
          href={`/teden/surovine?od=${pon}`}
          className="flex min-h-14 items-center justify-center rounded-xl bg-gray-200 px-4 text-lg font-bold"
        >
          {B.seznam.gumbSeznam}
        </Link>
      )}
      <TedenPlan key={naloge.map((n) => `${n.id}:${n.datum}:${n.vrstniRed}:${n.status}:${n.prevzelId}:${n.zaVlogo}`).join("|")} dnevi={dnevi} admin={u?.vloga === "admin"} />
    </section>
  );
}
