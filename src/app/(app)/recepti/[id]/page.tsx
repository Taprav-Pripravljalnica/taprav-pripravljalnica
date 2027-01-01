import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Copy, History, Languages, Timer } from "lucide-react";
import { vJeziku } from "@/lib/prevod-streznik";
import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajPrijavo } from "@/lib/seja";
import { cilji } from "@/lib/zaloga-streznik";
import { KarticaCilja } from "@/app/(app)/admin/cilji/kartica";
import { podatkiUrejanja } from "../podatki-urejanja";
import { PregledRecepta } from "./pregled-recepta";

const povezava = "flex min-h-14 items-center gap-2 rounded-xl bg-gray-200 px-3 text-lg leading-tight lg:min-h-11 lg:px-4";

export default async function Recept({ params }: PageProps<"/recepti/[id]">) {
  const B = await besedila();
  const { id } = await params;
  const u = await zahtevajPrijavo(`/recepti/${id}`);
  const r = await (await podatki()).receptPoId(id);
  if (!r || (!r.aktiven && u.vloga !== "admin")) notFound();

  // privzeta količina: ročno nastavljena, sicer zadnja narejena
  const baza = await podatki();
  const privzeta = await baza.privzetaKolicina(id);
  const zacetna = privzeta ?? (await baza.zadnjaIzvedbaRecepta(id))?.narocilo ?? null;

  // ista ciljna zaloga kot na /admin/cilji; neaktiven recept ali recept brez embalaže je nima
  // shortcut: `cilji` računa vse recepte; če bo stran počasna, dodaj filter po receptu
  const izdelki = u.vloga === "admin" ? (await cilji(vJeziku)).filter((i) => i.receptId === r.id) : [];

  // pakiranje surovin (npr. 1 kg) za prikaz pri sestavinah
  const pakiranja = Object.fromEntries(
    (await baza.seznamSurovin())
      .filter((s) => s.pakiranje && s.pakiranje > 0)
      .map((s) => [s.id, { pakiranje: s.pakiranje!, enota: s.enota }]),
  );

  return (
    <section className="flex flex-col gap-4">
      <Link href="/recepti" className="flex min-h-14 items-center gap-1 self-start text-lg font-semibold text-green-900 lg:min-h-11">
        <ChevronLeft size={26} /> {B.recepti.nazaj}
      </Link>
      {!r.aktiven && <p className="rounded-xl bg-amber-100 p-3 text-lg text-amber-950">{B.novRecept.neaktiven}</p>}
      {/* ključ: po shranjevanju (nova verzija) se izbrana količina nastavi na novo, ker se embalaža lahko spremeni */}
      <PregledRecepta
        key={r.trenutnaVerzija}
        recept={await vJeziku(r)}
        zacetna={zacetna}
        imaPrivzeto={!!privzeta}
        pakiranja={pakiranja}
        zaloga={
          izdelki.length > 0 && (
            <ul className="flex flex-col gap-6">
              {izdelki.map((i) => (
                <KarticaCilja key={`${i.kljuc}|${JSON.stringify(i.cilj)}`} izdelek={i} naReceptu />
              ))}
            </ul>
          )
        }
        urejanje={u.vloga === "admin" ? { recept: r, ...(await podatkiUrejanja(r.lastnikVlogaId)) } : null}
      >
        {u.vloga === "admin" && (
          <nav className="grid grid-cols-2 gap-2 border-t border-gray-300 pt-4 md:flex md:flex-wrap">
            <Link href={`/recepti/${r.id}/zgodovina`} className={povezava}>
              <History size={22} className="shrink-0" /> {B.urejevalnik.zgodovina}
            </Link>
            <Link href={`/recepti/${r.id}/meritve`} className={povezava}>
              <Timer size={22} className="shrink-0" /> {B.meritve.naslov}
            </Link>
            <Link href={`/recepti/${r.id}/prevodi`} className={povezava}>
              <Languages size={22} className="shrink-0" /> {B.prevodi.gumb}
            </Link>
            <Link href={`/recepti/nov?iz=${r.id}`} className={povezava}>
              <Copy size={22} className="shrink-0" /> {B.novRecept.podvoji}
            </Link>
          </nav>
        )}
      </PregledRecepta>
    </section>
  );
}
