import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { SeznamSurovin } from "./seznam-surovin";

export default async function Surovine() {
  const B = await besedila();
  await zahtevajAdmina();
  const surovine = await (await podatki()).seznamSurovin();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.admin.surovine}</h1>
      <SeznamSurovin surovine={surovine} />
    </section>
  );
}
