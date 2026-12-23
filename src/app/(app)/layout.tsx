import { trenutniUporabnik } from "@/lib/seja";
import { Navigacija } from "./navigacija";
import { Opozorilnik } from "@/components/opozorilnik";
import { JaviTezavo } from "@/components/javi-tezavo";
import { Glava } from "./glava";
import { odprtoDelo, opozorilaCakanja } from "@/lib/izvedbe-streznik";
import { TrakVTeku } from "./trak-v-teku";
import { VabiloObvestil } from "@/components/potisna-obvestila";
import { TrakRazveljavi } from "@/components/trak-razveljavi";
import { smeJavitiTezavo } from "@/lib/tezave-streznik";

export default async function AppOgrodje({ children }: LayoutProps<"/">) {
  const u = await trenutniUporabnik();
  const opozorila = u ? await opozorilaCakanja(u) : null;
  const delo = u ? await odprtoDelo(u) : [];

  return (
    <div className="flex min-h-dvh flex-col pb-[calc(var(--visina-menija)+1rem)] lg:pb-0 lg:pl-28">
      <Glava prijavljen={!!u} ime={u?.ime} />

      {opozorila && <Opozorilnik cakajoce={opozorila.cakajoce} casStreznika={opozorila.casStreznika} />}
      <main className="flex flex-1 flex-col p-4">{children}</main>
      {opozorila && <TrakVTeku delo={delo} cakajoce={opozorila.cakajoce} casStreznika={opozorila.casStreznika} />}
      {u && <TrakRazveljavi />}
      {u && <VabiloObvestil />}

      <Navigacija vloga={u?.vloga ?? null} pravice={u?.pravice ?? []} />
      {(await smeJavitiTezavo(u)) && <JaviTezavo />}
    </div>
  );
}
