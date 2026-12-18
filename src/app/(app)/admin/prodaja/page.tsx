import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";
import { podatkiProdaje } from "@/lib/prodaja-streznik";
import { Prodaja } from "./prodaja";

export default async function ProdajaStran() {
  const B = await besedila();
  const u = await zahtevajAdmina();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.prodaja.naslov}</h1>
      <p className="max-w-3xl text-lg text-gray-700">{B.prodaja.navodilo}</p>
      <Prodaja podatki={await podatkiProdaje(u)} />
    </section>
  );
}
