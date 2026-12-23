import Link from "next/link";
import { redirect } from "next/navigation";
import { besedila } from "@/lib/jezik";
import { trenutniUporabnik, varnaPot } from "@/lib/seja";
import { PinTipkovnica } from "./pin-tipkovnica";
import { IzbiraJezika } from "@/components/izbira-jezika";

export default async function Prijava({ searchParams }: PageProps<"/prijava">) {
  const B = await besedila();
  const nazaj = varnaPot((await searchParams).nazaj);
  if (await trenutniUporabnik()) redirect(nazaj);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background p-5">
      <IzbiraJezika />
      <h1 className="text-2xl font-bold">{B.prijava.naslov}</h1>
      <PinTipkovnica nazaj={nazaj} />
      <Link
        href="/"
        className="flex min-h-14 items-center rounded-xl px-4 text-lg text-green-900 underline underline-offset-4"
      >
        {B.prijava.nazaj}
      </Link>
    </main>
  );
}
