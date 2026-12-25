import type { ReactNode } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { casStetja, danes, dodajDni, zacetekTedna } from "@/lib/datum";
import { zahtevajAdmina } from "@/lib/seja";
import { naslednjiTeden } from "@/lib/osnutek-streznik";
import { pripraviTeden } from "@/lib/seznam-streznik";
import { izpisKolicine } from "@/lib/seznam-surovin";
import { PRIVZETI_MAIL, mailNabavi } from "@/lib/nabava";
import { preberiNastavitve } from "@/lib/nastavitve-streznik";
import { sestaviZnovaAkcija, zacniStetjeAkcija } from "./akcije";
import { Kopiraj } from "./kopiraj";
import { Poslji } from "./poslji";

const glavni = "flex min-h-14 w-full items-center justify-center rounded-xl bg-green-800 px-4 text-lg font-bold text-white";
const drugi = "flex min-h-14 w-full items-center justify-center rounded-xl bg-gray-200 px-4 text-lg font-bold";
const povezava = "flex min-h-14 items-center text-lg text-green-900 underline";

function Korak({ st, naslov, narejen, children }: { st: number; naslov: string; narejen: boolean; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-3 py-4 xl:px-4 xl:first:pl-0 xl:last:pr-0">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${narejen ? "bg-green-800 text-white" : "bg-gray-100"}`}>
          {narejen ? <Check size={20} /> : st}
        </span>
        {naslov}
      </h2>
      {children}
    </li>
  );
}

// Plan za naslednji teden v treh korakih (samo admin): preštej, potrdi, pošlji nabavniku.
export default async function NaslednjiTeden() {
  const B = await besedila();
  const t = B.naslednji;
  const u = await zahtevajAdmina();
  const d = await naslednjiTeden(u);
  const potrjen = d.stanje === "potrjen";
  const taTeden = zacetekTedna(danes());
  const seznam = potrjen ? await pripraviTeden(u, d.teden) : null;
  const zaNarociti = seznam?.vrstice.filter((v) => v.naroci > 0) ?? [];

  const fmt = (x: string) => new Intl.DateTimeFormat("sl-SI", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${x}T12:00:00Z`));
  const kdaj = d.presteto && new Date(d.presteto).toLocaleDateString(B.locale, { weekday: "long", day: "numeric", month: "numeric", timeZone: "Europe/Ljubljana" });

  // Poln gumb ima samo korak, ki je na vrsti.
  const zastarel = d.novoStetje !== null;
  const naVrsti = zastarel ? 2 : potrjen ? 3 : d.stanje === "odprt" || d.presteto ? 2 : 1;

  const mail = (await preberiNastavitve(u))?.nabava ?? PRIVZETI_MAIL;
  // Mail je vedno v slovenščini (nabavnik), ne glede na jezik vmesnika.
  const mailTeden = mailNabavi(mail, seznam?.vrstice ?? [], `${fmt(d.teden)}–${fmt(dodajDni(d.teden, 6))}`, seznam?.sestavineBrezKolicine);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col">
        <h1 className="text-2xl font-bold">{t.naslov}</h1>
        <span className="text-lg text-gray-600">{B.plan.tedenNaslov(fmt(d.teden), fmt(dodajDni(d.teden, 6)))}</span>
      </div>
      <ol className="flex flex-col divide-y divide-gray-300 border-y border-gray-300 xl:grid xl:grid-cols-3 xl:divide-x xl:divide-y-0">
        <Korak st={1} naslov={t.stetje} narejen={!!d.presteto}>
          <p className="text-gray-700">{kdaj ? t.presteto(kdaj) : t.stetjePojasnilo}</p>
          {d.brezCilja > 0 && (
            <p className="rounded-lg bg-amber-100 p-3 text-amber-900">
              {t.brezCilja(d.brezCilja, d.stIzdelkov)}{" "}
              <Link href="/admin/cilji" className="font-semibold underline">{t.vpisiCilje}</Link>
            </p>
          )}
          <form action={zacniStetjeAkcija}>
            <button type="submit" className={naVrsti === 1 ? glavni : drugi}>{d.presteto ? t.stejZnova : t.zacniStetje}</button>
          </form>
        </Korak>
        <Korak st={2} naslov={t.plan} narejen={potrjen}>
          <p className="text-gray-700">{potrjen ? t.potrjen : d.stanje === "odprt" ? t.pripravljen(d.stNovih) : t.cakaStetje}</p>
          {d.novoStetje !== null && (
            <>
              <p className="rounded-lg bg-amber-100 p-3 text-amber-900">
                <b>{B.osnutek.novoStetje(casStetja(d.novoStetje, B.locale))}</b> {B.osnutek.novoStetjePojasnilo}
              </p>
              <form action={sestaviZnovaAkcija}>
                <input type="hidden" name="teden" value={d.teden} />
                <button type="submit" className={glavni}>{B.osnutek.sestaviZnova}</button>
              </form>
            </>
          )}
          {potrjen ? (
            <Link href={`/?od=${d.teden}`} className={drugi}>{t.odpriPlan}</Link>
          ) : (
            <Link href={`/teden/osnutek?od=${d.teden}`} className={naVrsti === 2 && !zastarel ? glavni : drugi}>{t.odpriPlan}</Link>
          )}
          {/* brez štetja: recept in količina naravnost v plan */}
          <Link href={`/plan/nova?datum=${d.teden}&nazaj=${encodeURIComponent(`/?od=${d.teden}`)}`} className={drugi}>{t.dodajRecept}</Link>
        </Korak>
        <Korak st={3} naslov={t.nabava} narejen={false}>
          {seznam && seznam.sestavineBrezKolicine.length > 0 && (
            <p className="rounded-lg bg-amber-100 p-3 text-amber-900">
              <b>{B.seznam.sestavineBrezKolicine}:</b> {seznam.sestavineBrezKolicine.join(", ")}
            </p>
          )}
          {!seznam ? (
            <p className="text-gray-700">{t.cakaPotrditev}</p>
          ) : zaNarociti.length === 0 ? (
            <p className="text-gray-700">{B.seznam.nicZaNarociti}</p>
          ) : (
            <>
              <ul className="flex flex-col">
                {zaNarociti.map((v) => (
                  <li key={v.kljuc} className="flex justify-between gap-3 border-t border-gray-300 py-2 text-lg">
                    <span>{v.ime}</span>
                    <b className="text-right tabular-nums">{izpisKolicine(v.naroci, v.enota)}</b>
                  </li>
                ))}
              </ul>
              <p className="text-gray-700">{t.preveriImamo}</p>
              {mail.naslov ? (
                <Poslji naslov={mail.naslov} zadeva={mailTeden.zadeva} besedilo={mailTeden.besedilo} siv={naVrsti !== 3} />
              ) : (
                <p className="rounded-lg bg-amber-100 p-3 text-amber-900">
                  {t.brezNaslova}{" "}
                  <Link href="/admin/nastavitve#nabava" className="font-semibold underline">{t.vpisiNaslov}</Link>
                </p>
              )}
              <Kopiraj besedilo={mailTeden.besedilo} siv={!!mail.naslov || naVrsti !== 3} />
            </>
          )}
          <Link href={`/teden/surovine?od=${d.teden}`} className={drugi}>{t.celSeznam}</Link>
        </Korak>
      </ol>
      <div className="flex flex-wrap justify-center gap-x-6">
        <span className="flex min-h-14 items-center text-lg text-gray-700">{B.plan.taTedenGumb}:</span>
        <Link href={`/teden/osnutek?od=${taTeden}`} className={povezava}>{B.osnutek.naslov}</Link>
        <Link href={`/teden/surovine?od=${taTeden}`} className={povezava}>{B.seznam.gumbSeznam}</Link>
      </div>
    </section>
  );
}
