import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { UrejanjePrevodov } from "./urejanje-prevodov";

export default async function Prevodi({ params, searchParams }: PageProps<"/recepti/[id]/prevodi">) {
  const B = await besedila();
  await zahtevajAdmina();
  const { id } = await params;
  const { jezik: j } = await searchParams;
  const jezik = j === "hi" ? "hi" : "en";
  const r = await (await podatki()).receptPoId(id);
  if (!r) notFound();
  const tab = (x: "en" | "hi") =>
    `flex min-h-12 flex-1 items-center justify-center rounded-lg px-4 text-lg font-bold ${x === jezik ? "bg-green-800 text-white" : "text-gray-700"}`;

  return (
    <section className="flex flex-col gap-4">
      <Link href={`/recepti/${id}`} className="flex min-h-14 items-center gap-1 self-start text-lg font-semibold text-green-900">
        <ChevronLeft size={28} /> {r.ime}
      </Link>
      <h1 className="text-3xl font-bold">{B.prevodi.naslov}</h1>
      <nav className="flex w-full max-w-sm rounded-xl bg-gray-200 p-1" aria-label={B.prevodi.jezik}>
        {(["en", "hi"] as const).map((x) => (
          <Link key={x} href={`/recepti/${id}/prevodi?jezik=${x}`} className={tab(x)} aria-current={x === jezik ? "page" : undefined}>
            {B.jezik.imena[x]}
          </Link>
        ))}
      </nav>
      <p className="rounded-xl bg-amber-100 p-3 text-lg text-amber-950">{B.prevodi.namig}</p>
      <p className="text-lg text-gray-700">{B.prevodi.sestavineNamig}</p>
      <UrejanjePrevodov key={jezik} recept={r} jezik={jezik} />
    </section>
  );
}
