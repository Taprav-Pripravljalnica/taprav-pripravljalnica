import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";
import { preberiNastavitve } from "@/lib/nastavitve-streznik";
import { ObrazecNastavitev } from "./obrazec";

export default async function Nastavitve() {
  const B = await besedila();
  const u = await zahtevajAdmina();
  const n = (await preberiNastavitve(u))!;
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.admin.nastavitve}</h1>
      <ObrazecNastavitev zacetne={n} />
    </section>
  );
}
