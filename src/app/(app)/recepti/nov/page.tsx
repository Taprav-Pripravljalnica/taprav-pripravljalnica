import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { NovRecept } from "./nov-recept";

/** Nov recept nastane kot kopija obstoječega; `?iz=<id>` ga že izbere. */
export default async function NovReceptStran({ searchParams }: PageProps<"/recepti/nov">) {
  const B = await besedila();
  await zahtevajAdmina();
  const { iz } = await searchParams;
  const recepti = (await (await podatki()).seznamReceptov()).map(({ id, ime, kategorija }) => ({ id, ime, kategorija }));
  return (
    <section className="flex flex-col gap-4 lg:max-w-3xl">
      <h1 className="text-2xl font-bold">{B.urejevalnik.nov}</h1>
      <NovRecept recepti={recepti} iz={typeof iz === "string" ? iz : null} />
    </section>
  );
}
