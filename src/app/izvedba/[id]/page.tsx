import { notFound } from "next/navigation";
import { NapakaIzvedbe, naloziIzvedbo } from "@/lib/izvedbe-streznik";
import { imaPravico } from "@/lib/pravice";
import { zahtevajPrijavo } from "@/lib/seja";
import { podatki as baza } from "@/lib/podatki";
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
  const baza0 = await baza();
  // Za »Je kdo pomagal?«: samo id in ime (brez ostalih podatkov o osebi).
  const sodelavci = (await baza0.seznamUporabnikov())
    .filter((x) => x.aktiven && x.id !== u.id)
    .map((x) => ({ id: x.id, ime: x.ime }));
  // pakiranje surovin (npr. 1 kg) za prikaz pri sestavinah
  const pakiranja = Object.fromEntries(
    (await baza0.seznamSurovin())
      .filter((s) => s.pakiranje && s.pakiranje > 0)
      .map((s) => [s.id, { pakiranje: s.pakiranje!, enota: s.enota }]),
  );

  return (
    // data-delo: zaslon med delom, z velikimi merami (globals.css)
    <div data-delo className="contents">
      <IzvedbaZaslon
        izvedba={izvedba}
        recept={await vJeziku(recept)}
        dnevnik={dnevnik}
        odpisi={odpisi}
        oprema={oprema}
        moznostiOdpisa={await moznostiOdpisa()}
        pakiranja={pakiranja}
        casStreznika={casStreznika}
        admin={u.vloga === "admin"}
        smeUrejati={imaPravico(u, "ureja_recepte")}
        sodelavci={sodelavci}
      />
    </div>
  );
}
