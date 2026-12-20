import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";
import { podatkiUrejanja } from "../podatki-urejanja";
import { Urejevalnik } from "../urejevalnik";

export default async function NovRecept() {
  const B = await besedila();
  await zahtevajAdmina();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.urejevalnik.nov}</h1>
      <Urejevalnik recept={null} {...(await podatkiUrejanja())} />
    </section>
  );
}
