"use server";

import { shraniNarocnino } from "@/lib/obvestila-streznik";
import { trenutniUporabnik } from "@/lib/seja";

export async function shraniNarocninoAkcija(n: { endpoint: string; p256dh: string; auth: string }) {
  const u = await trenutniUporabnik();
  if (u) await shraniNarocnino(u, n);
}
