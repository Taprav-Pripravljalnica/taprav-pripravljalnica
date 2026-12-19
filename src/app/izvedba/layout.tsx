import { zahtevajPrijavo } from "@/lib/seja";
import { opozorilaCakanja } from "@/lib/izvedbe-streznik";
import { smeJavitiTezavo } from "@/lib/tezave-streznik";
import { JaviTezavo } from "@/components/javi-tezavo";
import { Opozorilnik } from "@/components/opozorilnik";

// Izvedba recepta je celozaslonska: brez glave in spodnje vrstice.
// Opozorilo se pokaže, ko poteče čakanje druge naloge.
export default async function IzvedbaOgrodje({ children }: LayoutProps<"/izvedba">) {
  const u = await zahtevajPrijavo("/");
  const { cakajoce, casStreznika } = await opozorilaCakanja(u);
  return (
    <div className="delovni flex h-dvh flex-col overflow-y-auto bg-background">
      <Opozorilnik cakajoce={cakajoce} casStreznika={casStreznika} />
      {children}
      {(await smeJavitiTezavo(u)) && <JaviTezavo />}
    </div>
  );
}
