import { besedila } from "@/lib/jezik";
import { danes, veljavenDatum } from "@/lib/datum";
import { podatki, type Recept } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { ObrazecNaloge } from "./obrazec-naloge";

export default async function NovaNaloga({ searchParams }: PageProps<"/plan/nova">) {
  const B = await besedila();
  await zahtevajAdmina();
  const { datum, recept, nazaj } = await searchParams;
  const p = await podatki();
  const aktivni = (await p.seznamReceptov()).filter((r) => r.aktiven);
  const polni = await p.receptiPoIdih(aktivni.map((r) => r.id));
  const recepti = aktivni.map((r) => polni.get(r.id)).filter((r): r is Recept => !!r);

  return (
    <section className="flex flex-col gap-4 lg:max-w-3xl">
      <h1 className="text-2xl font-bold">{B.plan.novaNaslov}</h1>
      <ObrazecNaloge
        recepti={recepti}
        zacetniDatum={veljavenDatum(datum) ? datum : danes()}
        zacetniRecept={typeof recept === "string" ? recept : undefined}
        nazaj={typeof nazaj === "string" && /^(\/obhod\/[\w-]+|\/\?od=\d{4}-\d{2}-\d{2})$/.test(nazaj) ? nazaj : undefined}
      />
    </section>
  );
}
