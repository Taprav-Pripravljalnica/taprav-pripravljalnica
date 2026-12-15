import { vJeziku } from "@/lib/prevod-streznik";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { danes, dodajDni, imeDneva, veljavenDatum, zacetekTedna } from "@/lib/datum";
import { podatki, type PlanNaloga } from "@/lib/podatki";
import { naDrugiDan } from "@/lib/osnutek";
import { povzetekKolicine } from "@/lib/povzetek-kolicine";
import { trenutniUporabnik } from "@/lib/seja";
import { zagotoviFiksne } from "@/lib/plan-streznik";
import { zLastniki } from "@/lib/vloge-streznik";
import { opozorilaRoka, posebneNaloge } from "@/lib/zaloga-streznik";
import { imaPravico } from "@/lib/pravice";
import { NalogaKartica, type NalogaPrikaz } from "./naloga-kartica";
import { Osvezevalec } from "./osvezevalec";
import { VTeku } from "./v-teku";
import { TedenPlan, type NalogaVTednu } from "./teden/teden-plan";

// Plan dela: en sam seznam po dnevih (pon–ned). Viden vsem, tudi brez prijave (samo ogled).
// Prevzem nalog in ostali gumbi so na voljo samo prijavljenim.
export default async function PlanDela({ searchParams }: PageProps<"/">) {
  const B = await besedila();
  const u = await trenutniUporabnik();
  const p = await podatki();
  const { od } = await searchParams;
  const dan = danes();
  const pon = zacetekTedna(veljavenDatum(od) ? od : dan);
  const ned = dodajDni(pon, 6);
  const jeTaTeden = pon === zacetekTedna(dan);
  await zagotoviFiksne(u, pon, ned, dan);
  const naloge = await zLastniki(await p.planNaloge(pon, ned));
  // Neopravljene naloge iz prejšnjih dni (zadnjih 30) so v tem tednu na vrhu kot »nujno«.
  const zamujene = jeTaTeden
    ? (await zLastniki(await p.planNaloge(dodajDni(dan, -30), dodajDni(dan, -1)))).filter((n) => n.status !== "koncano")
    : [];

  // Količine kot besedilo (potrebujemo recepte)
  const recepti = new Map(
    await Promise.all(
      [...new Set([...naloge, ...zamujene].map((n) => n.receptId).filter((x): x is string => !!x))].map(
        async (id) => {
          const r = await p.receptPoId(id);
          return [id, r ? await vJeziku(r) : null] as const;
        },
      ),
    ),
  );
  // Moje izvedbe v teku -> gumb »Nadaljuj recept«
  const mojeIzvedbe = u ? await p.odprteIzvedbeUporabnika(u.id) : [];
  const izvedbaNaloge = new Map(mojeIzvedbe.filter((i) => i.planNalogaId).map((i) => [i.planNalogaId!, i.id]));
  const uporabniki = u?.vloga === "admin" ? (await p.seznamUporabnikov()).filter((x) => x.aktiven) : [];

  const posebne = await posebneNaloge(u, [...naloge, ...zamujene]);
  const opozorila = u ? await opozorilaRoka(vJeziku) : [];

  // Dvodnevni recept na drugi dan ni »nujno«, ampak današnja (ali prihodnja) naloga z oznako »2. dan«.
  const { delovniDnevi = [1, 2, 3, 4, 5] } = await p.nastavitve();
  const nujne: typeof zamujene = [];
  const drugiDnevi: ((typeof naloge)[number] & { drugiDan?: boolean })[] = [];
  for (const n of zamujene) {
    const drugi = naDrugiDan(n, n.receptId ? recepti.get(n.receptId) : null, delovniDnevi, dan);
    if (drugi) drugiDnevi.push(drugi);
    else nujne.push(n);
  }
  // vsaka naloga je na seznamu samo enkrat
  const drugje = new Set(zamujene.map((n) => n.id));
  const vPlanu = [...naloge.filter((n) => !drugje.has(n.id)), ...drugiDnevi];

  const vrstica = (n: PlanNaloga & { drugiDan?: boolean }, nujno = false): NalogaVTednu => {
    const r = n.receptId ? recepti.get(n.receptId) : null;
    const prikaz: NalogaPrikaz = {
      ...n,
      receptIme: r?.ime ?? n.receptIme,
      kolicina: r && n.narocilo ? povzetekKolicine(r, n.narocilo) : null,
      izvedbaId: izvedbaNaloge.get(n.id) ?? null,
      posebna: posebne.get(n.id),
    };
    const ime = n.vrsta === "obhod" ? B.zaloga.obhod : (prikaz.receptIme ?? n.besedilo ?? "");
    return {
      id: n.id,
      ime: n.drugiDan ? B.osnutek.drugiDan(ime) : ime,
      recept: !!n.receptId,
      kolicina: prikaz.kolicina,
      status: n.status,
      oseba: n.status === "koncano" ? prikaz.koncalIme : (prikaz.prevzelIme ?? prikaz.zaVlogo ?? null),
      moja: !!u && n.status !== "koncano" && (n.prevzelId === u.id || !!prikaz.kandidati?.includes(u.id)),
      drugiDan: !!n.drugiDan,
      podrobnosti: (
        <NalogaKartica
          nujno={nujno}
          naloga={prikaz}
          jaz={u ? { id: u.id, vloga: u.vloga } : null}
          uporabniki={uporabniki.map((x) => ({ id: x.id, ime: x.ime }))}
          zacniPrvi={!!u && u.vloga !== "admin" && n.datum <= dan}
        />
      ),
    };
  };

  const dnevi = Array.from({ length: 7 }, (_, i) => dodajDni(pon, i)).map((datum) => ({
    datum,
    ime: imeDneva(datum, true, B.locale),
    preteklo: datum < dan,
    danes: datum === dan,
    naloge: vPlanu.filter((n) => n.datum === datum).map((n) => vrstica(n)),
  }));

  const fmt = (d: string) => new Intl.DateTimeFormat(B.locale, { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const puscica = "flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gray-200 active:bg-gray-300";
  const povezava = "flex min-h-14 items-center text-lg text-green-900 underline";

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Osvezevalec />
      {!u && (
        <p className="flex items-center gap-3 rounded-xl bg-amber-100 p-4 text-lg font-semibold text-amber-900">
          <Eye size={28} className="shrink-0" /> {B.ogled.pasica}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <Link href={`/?od=${dodajDni(pon, -7)}`} aria-label={B.plan.prejsnjiTeden} className={puscica}>
          <ChevronLeft size={30} />
        </Link>
        <div className="flex flex-col items-center">
          <h1 className="text-center text-2xl font-bold">{B.plan.tedenNaslov(fmt(pon), fmt(ned))}</h1>
          {!jeTaTeden && (
            <Link href="/" className="text-lg text-green-900 underline">
              {B.plan.taTedenGumb}
            </Link>
          )}
        </div>
        <Link href={`/?od=${dodajDni(pon, 7)}`} aria-label={B.plan.naslednjiTeden} className={puscica}>
          <ChevronRight size={30} />
        </Link>
      </div>

      {u && <VTeku u={u} />}

      {u?.vloga === "admin" && (
        <Link href="/teden/naslednji" className="flex min-h-14 items-center justify-center rounded-xl bg-green-800 px-4 text-lg font-bold text-white">
          {B.naslednji.naslov}
        </Link>
      )}
      {(u?.vloga === "admin" || imaPravico(u, "potrdi_plan") || imaPravico(u, "ureja_zalogo")) && (
        <div className="flex flex-wrap justify-center gap-x-6">
          {u?.vloga === "admin" && jeTaTeden && (
            <Link href={`/teden/osnutek?od=${pon}`} className={povezava}>
              {B.osnutek.naslov}
            </Link>
          )}
          {(imaPravico(u, "potrdi_plan") || imaPravico(u, "ureja_zalogo")) && (
            <Link href={`/teden/surovine?od=${pon}`} className={povezava}>
              {B.seznam.gumbSeznam}
            </Link>
          )}
        </div>
      )}

      {opozorila.length > 0 && (
        <details className="rounded-xl border-2 border-red-600 bg-red-50 px-4">
          <summary className="flex min-h-14 cursor-pointer items-center gap-2 text-lg font-bold text-red-800">
            <AlertTriangle size={24} /> {B.zaloga.opozorila} ({opozorila.length})
          </summary>
          <ul className="flex flex-col gap-1 text-lg">
            {opozorila.map((o) => (
              <li key={`${o.kljuc}|${o.izdelano}|${o.kolicina}`}>
                <b>{o.recept} · {o.embalaza}</b>: {o.kolicina} ×,{" "}
                {(o.pretecena ? B.zaloga.pretekla : B.zaloga.potece)(imeDneva(o.izteka!, false, B.locale))}
              </li>
            ))}
          </ul>
          <Link href="/odpisi" className={povezava}>
            {B.zaloga.odpisi}
          </Link>
        </details>
      )}

      <TedenPlan dnevi={dnevi} nujne={nujne.map((n) => vrstica(n, true))} admin={u?.vloga === "admin"} zapriPretekle={jeTaTeden} />
    </section>
  );
}
