import { notFound } from "next/navigation";
import { NapakaIzvedbe, naloziIzvedbo } from "@/lib/izvedbe-streznik";
import { zahtevajPrijavo } from "@/lib/seja";
import { moznostiOdpisa, vJeziku } from "@/lib/prevod-streznik";
import { IzvedbaZaslon } from "./izvedba-zaslon";

export default async function Izvedba({ params }: PageProps<"/izvedba/[id]">) {
  const { id } = await params;
  const u = await zahtevajPrijavo(`/izvedba/${id}`);
  let podatki;
  try {
    podatki = await naloziIzvedbo(u, id);
  } catch (e) {
    if (e instanceof NapakaIzvedbe) notFound();
    throw e;
  }
  const { izvedba, recept, dnevnik, odpisi, oprema, casStreznika } = podatki;

  return (
    <IzvedbaZaslon
      izvedba={izvedba}
      recept={await vJeziku(recept)}
      dnevnik={dnevnik}
      odpisi={odpisi}
      oprema={oprema}
      moznostiOdpisa={await moznostiOdpisa()}
      casStreznika={casStreznika}
      admin={u.vloga === "admin"}
    />
  );
}
