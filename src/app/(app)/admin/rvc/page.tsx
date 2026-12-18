import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";
import { podatkiRvc } from "@/lib/rvc-streznik";
import { Rvc } from "./rvc";

export default async function RvcStran() {
  const B = await besedila();
  const u = await zahtevajAdmina();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.rvc.naslov}</h1>
      <p className="max-w-3xl text-lg text-gray-700">{B.rvc.navodilo}</p>
      <Rvc podatki={await podatkiRvc(u)} />
    </section>
  );
}
