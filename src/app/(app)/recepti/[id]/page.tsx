import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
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
      <Link href="/recepti" className="flex min-h-14 items-center gap-1 self-start text-lg font-semibold text-green-900">
        <ChevronLeft size={28} /> {B.recepti.nazaj}
      </Link>
      <PregledRecepta recept={r} />
    </section>
  );
}
