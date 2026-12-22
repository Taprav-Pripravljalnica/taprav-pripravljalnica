"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { zahtevajAdmina } from "@/lib/seja";
import { NapakaOsnutka, sestaviOsnutek, zacniStetje } from "@/lib/osnutek-streznik";

export async function zacniStetjeAkcija() {
  const u = await zahtevajAdmina();
  redirect(`/obhod/${await zacniStetje(u)}`);
}

/** Osnutek znova iz zadnjega štetja; če ne gre (npr. teden brez delovnih dni), napako pokaže stran osnutka. */
export async function sestaviZnovaAkcija(formData: FormData) {
  const u = await zahtevajAdmina();
  const teden = String(formData.get("teden"));
  try {
    await sestaviOsnutek(u, teden);
  } catch (e) {
    if (!(e instanceof NapakaOsnutka)) throw e;
    redirect(`/teden/osnutek?od=${teden}`);
  }
  revalidatePath("/teden/naslednji");
  revalidatePath("/teden/osnutek");
}
