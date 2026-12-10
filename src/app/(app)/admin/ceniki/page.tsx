import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";
import { podatkiCenikov } from "@/lib/ceniki-streznik";
import { danes } from "@/lib/datum";
import { Ceniki } from "./ceniki";

export default async function CenikiStran() {
  const B = await besedila();
  const u = await zahtevajAdmina();
  const d = (await podatkiCenikov(u))!;
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.admin.ceniki}</h1>
      <Ceniki podatki={d} danes={danes()} />
    </section>
  );
}
