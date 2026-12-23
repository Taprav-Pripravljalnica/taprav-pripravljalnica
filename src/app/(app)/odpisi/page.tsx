import Link from "next/link";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { dodajMesece, imeMeseca, obmocjeMeseca, taMesec, veljavenMesec } from "@/lib/datum";
import { podatki } from "@/lib/podatki";
import { fmt } from "@/lib/preracun";
import { zahtevajPrijavo } from "@/lib/seja";
import { NovOdpis } from "./nov-odpis";
import { Razveljavi } from "./razveljavi";
import { moznostiOdpisa } from "@/lib/prevod-streznik";

// Odpisi: vnos izven recepta + seznam po mesecih.
// Uporabnik vidi svoje odpise, admin vse (in jih lahko izvozi v CSV).
export default async function Odpisi({ searchParams }: PageProps<"/odpisi">) {
  const B = await besedila();
  const u = await zahtevajPrijavo("/odpisi");
  const { mesec: m, drugo } = await searchParams;
  const mesec = veljavenMesec(m) ? m : taMesec();
  const admin = u.vloga === "admin";
  const p = await podatki();
  const { od, do_ } = obmocjeMeseca(mesec);
  const odpisi = await p.odpisiObdobja(od, do_, admin ? null : u.id);

  const moznosti = await moznostiOdpisa();
  // Vpisi pod »drugo« ne gredo v zalogo: admin jih vidi izpostavljene in jih lahko pregleda posebej.
  const steviloDrugo = odpisi.filter((o) => o.vrsta === "drugo").length;
  const samoDrugo = admin && drugo === "1";
  const prikazani = samoDrugo ? odpisi.filter((o) => o.vrsta === "drugo") : odpisi;

  const skupajG = odpisi.filter((o) => o.enota === "g").reduce((v, o) => v + o.kolicina, 0);
  const skupajKos = odpisi.filter((o) => o.enota === "kos").reduce((v, o) => v + o.kolicina, 0);
  const cas = new Intl.DateTimeFormat("sl-SI", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Ljubljana",
  });
  const jeTaMesec = mesec === taMesec();
  const puscica = "flex h-14 w-14 items-center justify-center rounded-xl bg-gray-200 active:bg-gray-300";

  return (
    <section className="flex flex-col gap-4">
      <h1 className="sr-only">{B.zavihki.odpisi}</h1>
      <NovOdpis moznosti={moznosti} />

      <div className="flex items-center justify-center gap-4">
        <Link href={`/odpisi?mesec=${dodajMesece(mesec, -1)}`} aria-label={B.odpis.prejsnji} className={puscica}>
          <ChevronLeft size={30} />
        </Link>
        <div className="flex min-w-0 flex-col items-center text-center">
          <span className="text-base text-gray-600">{admin ? B.odpis.vsi : B.odpis.moji}</span>
          <h2 className="text-xl font-bold first-letter:uppercase">{imeMeseca(mesec, B.locale)}</h2>
        </div>
        {jeTaMesec ? (
          <span className="h-14 w-14" />
        ) : (
          <Link href={`/odpisi?mesec=${dodajMesece(mesec, 1)}`} aria-label={B.odpis.naslednji} className={puscica}>
            <ChevronRight size={30} />
          </Link>
        )}
      </div>

      {admin && odpisi.length > 0 && (
        <a
          href={`/odpisi/csv?mesec=${mesec}`}
          className="flex min-h-14 items-center justify-center gap-2 self-start rounded-xl bg-gray-200 px-4 text-lg font-bold active:bg-gray-300"
        >
          <Download size={24} /> {B.odpis.izvoz}
        </a>
      )}

      {admin && steviloDrugo > 0 && (
        <Link
          href={`/odpisi?mesec=${mesec}${samoDrugo ? "" : "&drugo=1"}`}
          className="flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-100 p-3 text-lg font-semibold text-amber-950"
        >
          <span>{B.odpis.drugoStevilo(steviloDrugo)}</span>
          <span className="underline">{samoDrugo ? B.odpis.pokaziVse : B.odpis.pokaziDrugo}</span>
        </Link>
      )}

      {odpisi.length === 0 ? (
        <p className="text-xl text-gray-600">{B.odpis.ni}</p>
      ) : (
        <>
          {admin && (
            <p className="text-xl font-semibold">
              {B.odpis.skupaj}: {[skupajG ? `${fmt(skupajG, 1)} g` : "", skupajKos ? `${fmt(skupajKos, 1)} kos` : ""]
                .filter(Boolean)
                .join(" + ")}
            </p>
          )}
          <ul className="flex flex-col divide-y divide-gray-200 rounded-xl border border-gray-300 bg-white lg:grid lg:grid-cols-2 lg:items-start lg:gap-3 lg:divide-y-0 lg:border-0 lg:bg-transparent 2xl:grid-cols-3">
            {prikazani.map((o) => (
              <li key={o.id} className="flex flex-col gap-1 p-4 lg:rounded-xl lg:border lg:border-gray-300 lg:bg-white">
                <div className="flex justify-between gap-3 text-xl">
                  <b>{o.izdelekAliSurovina}</b>
                  <b className="tabular-nums">
                    {fmt(o.kolicina, 1)} {o.enota}
                  </b>
                </div>
                <div className="flex flex-wrap gap-x-3 text-lg text-gray-700">
                  <span>{cas.format(new Date(o.datum))}</span>
                  <span>· {B.odpis.razlogi[o.razlog]}</span>
                  {admin && <span>· {o.uporabnikIme}</span>}
                  {o.receptIme && <span>· {B.odpis.izRecepta(o.receptIme)}</span>}
                </div>
                {o.vrsta === "drugo" && (
                  <span className="self-start rounded-lg bg-amber-100 px-2 py-1 text-base font-semibold text-amber-950">
                    {B.odpis.neStejeVZalogo}
                  </span>
                )}
                {o.opomba && <p className="text-lg italic text-gray-700">{o.opomba}</p>}
                {admin && <Razveljavi id={o.id} />}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
