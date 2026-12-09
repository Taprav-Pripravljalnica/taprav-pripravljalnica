import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { UrejanjePrevodov } from "./urejanje-prevodov";

export default async function Prevodi({ params }: PageProps<"/recepti/[id]/prevodi">) {
  const B = await besedila();
  await zahtevajAdmina();
  const { id } = await params;
  const jezik = "en" as const;
  const r = await (await podatki()).receptPoId(id);
  if (!r) notFound();

  return (
    <section className="flex flex-col gap-4">
      <Link href={`/recepti/${id}`} className="flex min-h-14 items-center gap-1 self-start text-lg font-semibold text-green-900">
        <ChevronLeft size={28} /> {r.ime}
      </Link>
      <h1 className="text-3xl font-bold">{B.prevodi.naslov}</h1>
      <p className="text-xl font-semibold">{B.prevodi.jezik}: {B.jezik.imena[jezik]}</p>
      <p className="rounded-xl bg-amber-100 p-3 text-lg text-amber-950">{B.prevodi.namig}</p>
      <p className="text-lg text-gray-700">{B.prevodi.sestavineNamig}</p>
      <UrejanjePrevodov key={jezik} recept={r} jezik={jezik} />
    </section>
  );
}
