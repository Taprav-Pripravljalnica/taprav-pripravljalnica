import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { SeznamUporabnikov } from "./seznam-uporabnikov";

export default async function Uporabniki() {
  const B = await besedila();
  const u = await zahtevajAdmina();
  const uporabniki = await (await podatki()).seznamUporabnikov();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.admin.uporabniki}</h1>
      <SeznamUporabnikov uporabniki={uporabniki} jazId={u.id} />
    </section>
  );
}
