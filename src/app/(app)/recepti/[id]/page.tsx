import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, History, Pencil, Play } from "lucide-react";
import { B } from "@/lib/besedila";
import { podatki } from "@/lib/podatki";
import { zahtevajPrijavo } from "@/lib/seja";
import { PregledRecepta } from "./pregled-recepta";

export default async function Recept({ params }: PageProps<"/recepti/[id]">) {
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
          <div className="flex gap-2">
            <Link
              href={`/recepti/${r.id}/zgodovina`}
              className="flex min-h-14 items-center gap-2 rounded-xl bg-gray-200 px-4 text-lg font-bold"
            >
              <History size={22} /> {B.urejevalnik.zgodovina}
            </Link>
            <Link
              href={`/recepti/${r.id}/uredi`}
              className="flex min-h-14 items-center gap-2 rounded-xl bg-gray-200 px-4 text-lg font-bold"
            >
              <Pencil size={22} /> {B.urejevalnik.uredi}
            </Link>
          </div>
        )}
      </div>
      {r.aktiven && (
        <Link
          href={`/izvedba/nova/${r.id}`}
          className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-green-800 text-2xl font-bold text-white active:bg-green-900"
        >
          <Play size={30} /> {B.izvedba.zacniIzvedbo}
        </Link>
      )}
      <PregledRecepta recept={r} />
    </section>
  );
}
