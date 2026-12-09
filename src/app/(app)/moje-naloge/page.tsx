import { B } from "@/lib/besedila";
import { zahtevajPrijavo } from "@/lib/seja";
import { Kmalu } from "../kmalu";

export default async function Stran() {
  await zahtevajPrijavo("/moje-naloge");
  return <Kmalu naslov={B.zavihki.mojeNaloge} />;
}
