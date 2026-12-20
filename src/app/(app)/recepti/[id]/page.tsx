import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Copy, History, Languages, Play, Timer } from "lucide-react";
import { vJeziku } from "@/lib/prevod-streznik";
import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajPrijavo } from "@/lib/seja";
import { podatkiStroska } from "@/lib/stroski-streznik";
import { podatkiUrejanja } from "../podatki-urejanja";
import { PregledRecepta } from "./pregled-recepta";

export default async function Recept({ params }: PageProps<"/recepti/[id]">) {
  const B = await besedila();
  const { id } = await params;
  const u = await zahtevajPrijavo(`/recepti/${id}`);
  const r = await (await podatki()).receptPoId(id);
  if (!r || (!r.aktiven && u.vloga !== "admin")) notFound();

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/recepti" className="flex min-h-14 items-center gap-1 text-lg font-semibold text-green-900">
          <ChevronLeft size={28} /> {B.recepti.nazaj}
        </Link>
        {u.vloga === "admin" && (
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/recepti/${r.id}/zgodovina`}
              className="flex min-h-14 items-center gap-2 rounded-xl bg-gray-200 px-4 text-lg font-bold"
            >
              <History size={22} /> {B.urejevalnik.zgodovina}
            </Link>
            <Link
              href={`/recepti/${r.id}/meritve`}
              className="flex min-h-14 items-center gap-2 rounded-xl bg-gray-200 px-4 text-lg font-bold"
            >
              <Timer size={22} /> {B.meritve.naslov}
            </Link>
            <Link
              href={`/recepti/${r.id}/prevodi`}
              className="flex min-h-14 items-center gap-2 rounded-xl bg-gray-200 px-4 text-lg font-bold"
            >
              <Languages size={22} /> {B.prevodi.gumb}
            </Link>
            <Link
              href={`/recepti/nov?iz=${r.id}`}
              className="flex min-h-14 items-center gap-2 rounded-xl bg-gray-200 px-4 text-lg font-bold"
            >
              <Copy size={22} /> {B.novRecept.podvoji}
            </Link>
          </div>
        )}
      </div>
      {!r.aktiven && <p className="rounded-xl bg-amber-100 p-3 text-lg text-amber-950">{B.novRecept.neaktiven}</p>}
      {r.aktiven && (
        <Link
          href={`/izvedba/nova/${r.id}`}
          className="flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-green-800 text-2xl font-bold text-white active:bg-green-900"
        >
          <Play size={30} /> {B.izvedba.zacniIzvedbo}
        </Link>
      )}
      {/* ključ: po shranjevanju (nova verzija) se izbrana količina nastavi na novo, ker se embalaža lahko spremeni */}
      <PregledRecepta
        key={r.trenutnaVerzija}
        recept={await vJeziku(r)}
        strosek={await podatkiStroska(u)}
        urejanje={u.vloga === "admin" ? { recept: r, ...(await podatkiUrejanja(r.lastnikVlogaId)) } : null}
      />
    </section>
  );
}
