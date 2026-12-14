"use server";

import { redirect } from "next/navigation";
import { zahtevajAdmina } from "@/lib/seja";
import { zacniStetje } from "@/lib/osnutek-streznik";

export async function zacniStetjeAkcija() {
  const u = await zahtevajAdmina();
  redirect(`/obhod/${await zacniStetje(u)}`);
}
