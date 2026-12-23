import { notFound } from "next/navigation";
import { besedila } from "@/lib/jezik";
import { NapakaIzvedbe, naloziNarejeno } from "@/lib/izvedbe-streznik";
import { vJeziku } from "@/lib/prevod-streznik";
import { zahtevajPrijavo } from "@/lib/seja";
import { ObrazecIzplena } from "../izplen/obrazec";

// ✓ pri nalogi z receptom: delo, narejeno brez aplikacije; izplen se vpiše (plan ni privzet).
export default async function Narejeno({ params }: PageProps<"/plan/[id]/narejeno">) {
  const { id } = await params;
  const B = await besedila();
  const u = await zahtevajPrijavo(`/plan/${id}/narejeno`);
  let nalozeno;
  try {
    nalozeno = await naloziNarejeno(u, id);
  } catch (e) {
    if (e instanceof NapakaIzvedbe) notFound();
    throw e;
  }
  const recept = await vJeziku(nalozeno.recept);

  return (
    <section className="flex flex-col gap-2 lg:max-w-3xl">
      <h1 className="text-2xl font-bold">{recept.ime}</h1>
      <p className="text-lg text-gray-600">{B.plan.narejenoOpomba}</p>
      <ObrazecIzplena
        narejeno
        nalogaId={id}
        recept={recept}
        narocilo={nalozeno.narocilo}
        planiranoG={nalozeno.planiranoG}
        izplenKosi={null}
        izplenG={null}
      />
    </section>
  );
}
