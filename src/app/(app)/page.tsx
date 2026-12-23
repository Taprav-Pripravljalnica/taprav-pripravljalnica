import { vJeziku } from "@/lib/prevod-streznik";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { danes, danVTednu, dodajDni, imeDneva, veljavenDatum, zacetekTedna } from "@/lib/datum";
import { podatki, type PlanNaloga } from "@/lib/podatki";
import { datumiRecepta } from "@/lib/osnutek";
import { nalogeZaNadaljevanje } from "@/lib/izvedbe-streznik";
import { zaprtiDnevi, zaprtjaNaDan } from "@/lib/zaprtja";
import { povzetekKolicine } from "@/lib/povzetek-kolicine";
import { trenutniUporabnik } from "@/lib/seja";
import { zagotoviFiksne } from "@/lib/plan-streznik";
import { zLastniki } from "@/lib/vloge-streznik";
import { opozorilaRoka, posebneNaloge } from "@/lib/zaloga-streznik";
import { imaPravico, smePopravitiIzplen } from "@/lib/pravice";
import { HitriGumbi, NalogaKartica, type NalogaPrikaz } from "./naloga-kartica";
import { Osvezevalec } from "./osvezevalec";
import { VTeku } from "./v-teku";
import { TedenPlan, type NalogaVTednu } from "./teden/teden-plan";

type VPlanu = PlanNaloga & { danRecepta?: number; samoOgled?: boolean };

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
  // Podpis stanja PRED branjem podatkov: če se kaj spremeni med branjem, bo osvežitev kvečjemu odvečna, zaslon pa nikoli star.
  const podpis = await p.podpisPlana(veljavenDatum(od) ? od : dan);
  // Neodvisna branja hkrati. Neopravljene naloge iz prejšnjih dni (zadnjih 30) so v tem tednu na vrhu kot »nujno«.
  const [naloge, zamujeneVse, uporabnikiVsi, nastavitve, zaprtja, opozorila, fiksne] = await Promise.all([
    p.planNaloge(pon, ned).then((x) => zLastniki(x)),
    jeTaTeden ? p.planNaloge(dodajDni(dan, -30), dodajDni(dan, -1)).then((x) => zLastniki(x)) : Promise.resolve([]),
    u?.vloga === "admin" ? p.seznamUporabnikov() : Promise.resolve([]),
    p.nastavitve(),
    p.seznamZaprtij(pon),
    u ? opozorilaRoka(vJeziku) : Promise.resolve([]),
    p.seznamFiksnih(),
  ]);
  const poPotrebi = new Set(fiksne.filter((f) => f.poPotrebi).map((f) => f.id));
  const zamujene = zamujeneVse.filter((n) => n.status !== "koncano");
  const uporabniki = uporabnikiVsi.filter((x) => x.aktiven);

  // Količine kot besedilo (potrebujemo recepte)
  const idjiReceptov = [...new Set([...naloge, ...zamujene].map((n) => n.receptId).filter((x): x is string => !!x))];
  const [polniRecepti, posebne] = await Promise.all([p.receptiPoIdih(idjiReceptov), posebneNaloge(u, [...naloge, ...zamujene])]);
  const recepti = new Map(
    await Promise.all(
      idjiReceptov.map(async (id) => {
        const r = polniRecepti.get(id);
        return [id, r ? await vJeziku(r) : null] as const;
      }),
    ),
  );

  // Večdnevni recept, ki je začet, na 2., 3. … dan ni »nujno«, ampak naloga tistega dne (»2. dan«).
  // Dnevi, ki šele pridejo, so v planu samo za ogled; nezačeta naloga iz preteklosti je »nujno« kot vsaka druga.
  // shortcut: nadaljevanje iz prejšnjega tedna se ne vidi, ko gledaš naslednji teden vnaprej; ko bo treba, preberi še naloge pred `pon`.
  const { delovniDnevi = [1, 2, 3, 4, 5] } = nastavitve;
  const zaprti = zaprtiDnevi(zaprtja, dodajDni(dan, -30), dodajDni(ned, 31));
  const nujne: typeof zamujene = [];
  const vPlanu: VPlanu[] = [];
  const drugje = new Set(zamujene.map((n) => n.id));
  for (const n of [...naloge.filter((n) => !drugje.has(n.id)), ...zamujene]) {
    const datumi = n.status === "koncano" ? [n.datum] : datumiRecepta(n.datum, n.receptId ? recepti.get(n.receptId) : null, delovniDnevi, zaprti);
    const zaceta = n.status === "v_delu" || n.status === "na_cakanju";
    const i = !drugje.has(n.id) ? 0 : zaceta ? datumi.findIndex((d, j) => j > 0 && d >= dan) : -1;
    if (i < 0) {
      nujne.push(n);
      continue;
    }
    datumi.slice(i).forEach((datum, j) => vPlanu.push({ ...n, datum, danRecepta: i + j ? i + j + 1 : undefined, samoOgled: j > 0 }));
  }
  const vDelu = u
    ? [...vPlanu, ...nujne].filter((n: VPlanu) => !n.samoOgled && (n.status === "v_delu" || n.status === "na_cakanju") && n.receptId)
    : [];
  const zaNadaljevanje = await nalogeZaNadaljevanje(vDelu.map((n) => n.id));

  const vrstica = (n: VPlanu): NalogaVTednu => {
    const r = n.receptId ? recepti.get(n.receptId) : null;
    const prikaz: NalogaPrikaz = {
      ...n,
      receptIme: r?.ime ?? n.receptIme,
      kolicina: r && n.narocilo ? povzetekKolicine(r, n.narocilo, B.skatle) : null,
      posebna: posebne.get(n.id),
      nadaljuj: zaNadaljevanje.has(n.id),
    };
    const ime = n.vrsta === "obhod" ? B.zaloga.obhod : (prikaz.receptIme ?? n.besedilo ?? "");

    // Brez opombe in gumbov (tuja ali končana naloga) se vrstica ne odpre.
    const imaKaj =
      !n.samoOgled &&
      (!!n.opomba ||
      !!prikaz.posebna?.smeObhod ||
      smePopravitiIzplen(n, u) ||
      (!!u &&
        (u.vloga === "admin" ||
          (n.status !== "koncano" &&
            (!!prikaz.posebna?.smeIzdati ||
              (n.prevzelId === u.id && (n.status === "prevzeto" ? !prikaz.samodejni : n.status !== "odprto" && !n.vrsta)))))));
    return {
      id: n.samoOgled ? `${n.id}-${n.danRecepta}` : n.id,
      ime: n.danRecepta ? B.osnutek.danRecepta(n.danRecepta, ime) : ime,
      poPotrebi: !!n.fiksnaNalogaId && poPotrebi.has(n.fiksnaNalogaId),
      kolicina: prikaz.kolicina,
      status: n.samoOgled ? "odprto" : n.status,
      oseba: n.status === "koncano" ? prikaz.koncalIme : (u && n.prevzelId === u.id ? B.plan.tvoja : (prikaz.prevzelIme ?? prikaz.zaVlogo ?? null)),
      moja: !!u && n.status !== "koncano" && (n.prevzelId === u.id || !!prikaz.kandidati?.includes(u.id)),
      poznejsiDan: !!n.danRecepta,
      gumbi: u && !n.samoOgled && <HitriGumbi naloga={prikaz} jaz={{ id: u.id, vloga: u.vloga }} />,
      podrobnosti: imaKaj && (
        <NalogaKartica
          naloga={prikaz}
          jaz={u ? { id: u.id, vloga: u.vloga } : null}
          uporabniki={uporabniki.map((x) => ({ id: x.id, ime: x.ime }))}
        />
      ),
    };
  };

  const oblika = (o: Intl.DateTimeFormatOptions) => {
    const f = new Intl.DateTimeFormat(B.locale, { ...o, timeZone: "UTC" });
    return (d: string) => f.format(new Date(`${d}T12:00:00Z`));
  };
  const fmt = oblika({ day: "numeric", month: "numeric" });
  const dolgo = oblika({ weekday: "long" });
  const kratko = oblika({ weekday: "short" });
  // Dan, ki ni delovni, se pokaže samo, če ima nalogo ali zaprtje (ali je danes).
  const dnevi = Array.from({ length: 7 }, (_, i) => dodajDni(pon, i))
    .map((datum) => ({
      datum,
      ime: dolgo(datum),
      kratko: kratko(datum).replace(".", ""),
      datumIme: fmt(datum),
      stevilka: String(Number(datum.slice(8))),
      preteklo: datum < dan,
      danes: datum === dan,
      naloge: vPlanu.filter((n) => n.datum === datum).map((n) => vrstica(n)),
      zaprtje: zaprtjaNaDan(zaprtja, datum).map((z) => [B.koledar.vrste[z.vrsta], z.opis].filter(Boolean).join(": ")),
      zaprto: zaprti.has(datum),
    }))
    .filter((d) => delovniDnevi.includes(danVTednu(d.datum)) || d.naloge.length > 0 || d.zaprtje.length > 0 || d.danes);

  const prejsnji = `/?od=${dodajDni(pon, -7)}`;
  const naslednji = `/?od=${dodajDni(pon, 7)}`;
  const admin = u?.vloga === "admin";
  const puscica = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl active:bg-gray-100";
  const povezava = "flex min-h-14 items-center text-lg text-green-900 underline";

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-4 lg:max-w-none">
      <Osvezevalec podpis={podpis} />
      {!u && (
        <p className="flex items-center gap-3 rounded-xl bg-amber-100 p-4 text-lg font-semibold text-amber-900">
          <Eye size={28} className="shrink-0" /> {B.ogled.pasica}
        </p>
      )}
      <div className={`items-center gap-2 ${jeTaTeden ? "max-lg:sr-only lg:flex" : "flex"}`}>
        <Link href={prejsnji} aria-label={B.plan.prejsnjiTeden} className={`${puscica} max-lg:hidden`}>
          <ChevronLeft size={26} />
        </Link>
        <h1 className="text-xl font-bold lg:font-normal">{B.plan.tedenNaslov(fmt(pon), fmt(ned))}</h1>
        <Link href={naslednji} aria-label={B.plan.naslednjiTeden} className={`${puscica} max-lg:hidden`}>
          <ChevronRight size={26} />
        </Link>
        {!jeTaTeden && (
          <Link href="/" className={`${povezava} ml-auto lg:ml-2`}>
            {B.plan.taTedenGumb}
          </Link>
        )}
        {admin && (
          <Link href="/teden/naslednji" className="ml-auto flex min-h-13 items-center rounded-xl bg-green-800 px-6 text-lg font-bold text-white max-lg:hidden">
            {B.naslednji.naslov}
          </Link>
        )}
      </div>

      <TedenPlan dnevi={dnevi} nujne={nujne.map((n) => vrstica(n))} admin={admin} zapriPretekle={jeTaTeden} prejsnji={prejsnji} naslednji={naslednji}>
        {u && <VTeku u={u} />}

        {admin && (
          <Link href="/teden/naslednji" className="flex min-h-14 items-center justify-center rounded-xl bg-gray-200 px-4 text-lg font-bold lg:hidden">
            {B.naslednji.naslov}
          </Link>
        )}
        {/* Admin ima vse pod »Naslednji teden«; kdor ima samo pravico, potrebuje seznam tu. */}
        {u?.vloga !== "admin" && (imaPravico(u, "potrdi_plan") || imaPravico(u, "ureja_zalogo")) && (
          <div className="flex flex-wrap justify-center gap-x-6">
            <Link href={`/teden/surovine?od=${pon}`} className={povezava}>
              {B.seznam.gumbSeznam}
            </Link>
          </div>
        )}

        {opozorila.length > 0 && (
          <details className="rounded-3xl bg-red-50 px-4">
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
      </TedenPlan>
    </section>
  );
}
