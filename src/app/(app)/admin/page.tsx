import { B } from "@/lib/besedila";
import { zahtevajAdmina } from "@/lib/seja";
import { Kmalu } from "../kmalu";

export default async function Stran() {
  await zahtevajAdmina();
  return <Kmalu naslov={B.zavihki.admin} />;
}
