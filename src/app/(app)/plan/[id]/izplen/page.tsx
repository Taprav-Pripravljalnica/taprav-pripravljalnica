import { notFound } from "next/navigation";
import { besedila } from "@/lib/jezik";
import { NapakaIzvedbe, naloziIzplen } from "@/lib/izvedbe-streznik";
import { vJeziku } from "@/lib/prevod-streznik";
import { zahtevajPrijavo } from "@/lib/seja";
import { ObrazecIzplena } from "./obrazec";

// Popravek izplena končane naloge (kdor jo je naredil, in admin).
export default async function PopraviIzplen({ params }: PageProps<"/plan/[id]/izplen">) {
  const { id } = await params;
  const B = await besedila();
  const u = await zahtevajPrijavo(`/plan/${id}/izplen`);
  let nalozeno;
  try {
    nalozeno = await naloziIzplen(u, id);
  } catch (e) {
    if (e instanceof NapakaIzvedbe) notFound();
    throw e;
  }
  const { izvedba } = nalozeno;
  const recept = await vJeziku(nalozeno.recept);

  return (
    <section className="flex flex-col gap-2 lg:max-w-3xl">
      <h1 className="text-2xl font-bold">{recept.ime}</h1>
      <p className="text-lg text-gray-600">{B.plan.popraviIzplenOpomba}</p>
      <ObrazecIzplena
        nalogaId={id}
        recept={recept}
        narocilo={izvedba.narocilo}
        planiranoG={izvedba.planiranoG}
        izplenKosi={izvedba.izplenKosi}
        izplenG={izvedba.izplenG}
      />
    </section>
  );
}
