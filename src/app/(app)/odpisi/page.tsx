import { B } from "@/lib/besedila";
import { zahtevajPrijavo } from "@/lib/seja";
import { Kmalu } from "../kmalu";

export default async function Stran() {
  await zahtevajPrijavo("/odpisi");
  return <Kmalu naslov={B.zavihki.odpisi} />;
}
