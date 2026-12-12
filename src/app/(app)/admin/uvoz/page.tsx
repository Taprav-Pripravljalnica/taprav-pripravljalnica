import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";
import { ObrazecUvoza } from "./obrazec";

export default async function UvozStran() {
  const B = await besedila();
  await zahtevajAdmina();
  return (
    <section className="flex max-w-3xl flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.uvoz.naslov}</h1>
      <p className="text-lg text-gray-700">{B.uvoz.navodilo}</p>
      <ObrazecUvoza />
    </section>
  );
}
