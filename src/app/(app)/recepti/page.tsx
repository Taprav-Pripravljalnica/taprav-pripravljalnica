import { B } from "@/lib/besedila";
import { zahtevajPrijavo } from "@/lib/seja";
import { Kmalu } from "../kmalu";

export default async function Stran() {
  await zahtevajPrijavo("/recepti");
  return <Kmalu naslov={B.zavihki.recepti} />;
}
