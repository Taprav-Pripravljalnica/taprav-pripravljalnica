import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { SeznamUporabnikov } from "./seznam-uporabnikov";

export default async function Uporabniki() {
  const B = await besedila();
  const u = await zahtevajAdmina();
  const p = await podatki();
  const uporabniki = await p.seznamUporabnikov();
  const vloge = (await p.seznamVlog()).filter((v) => v.aktivna);
  return (
    <section className="flex flex-col gap-4">
      <SeznamUporabnikov naslov={B.admin.uporabniki} uporabniki={uporabniki} vloge={vloge} jazId={u.id} />
    </section>
  );
}
