import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { podatki } from "@/lib/podatki";
import { zahtevajPrijavo } from "@/lib/seja";
import { IzberiKolicino } from "./izberi-kolicino";

// Zaslon 1: količina. Predlog = zadnja narejena šarža tega recepta.
export default async function NovaIzvedba({ params }: PageProps<"/izvedba/nova/[receptId]">) {
  const { receptId } = await params;
  await zahtevajPrijavo(`/izvedba/nova/${receptId}`);
  const p = await podatki();
  const recept = await p.receptPoId(receptId);
  if (!recept || !recept.aktiven) notFound();
  const zadnja = await p.zadnjaIzvedbaRecepta(receptId);

  return (
    <main className="flex flex-col gap-4 p-4 pb-32">
      <Link
        href={`/recepti/${receptId}`}
        className="flex min-h-14 items-center gap-1 self-start text-lg font-semibold text-green-900"
      >
        <ChevronLeft size={28} /> {recept.ime}
      </Link>
      <IzberiKolicino recept={recept} predlog={zadnja?.narocilo ?? null} />
    </main>
  );
}
