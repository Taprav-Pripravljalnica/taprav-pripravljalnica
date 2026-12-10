import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { ceneSurovin } from "@/lib/cene-streznik";
import { zahtevajAdmina } from "@/lib/seja";
import { SeznamSurovin } from "./seznam-surovin";

export default async function Surovine() {
  const B = await besedila();
  const u = await zahtevajAdmina();
  const surovine = await (await podatki()).seznamSurovin();
  const cene = await ceneSurovin(u);
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.admin.surovine}</h1>
      <SeznamSurovin surovine={surovine} cene={cene} />
    </section>
  );
}
