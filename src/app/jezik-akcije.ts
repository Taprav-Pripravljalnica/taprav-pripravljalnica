"use server";

import { cookies } from "next/headers";
import { JEZIK_PISKOTEK } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { trenutniUporabnik } from "@/lib/seja";
import { veljavenJezik } from "@/lib/slovarji";

/** Izbira jezika: shrani se v napravo (piškotek) in prijavljeni osebi v profil. */
export async function nastaviJezikAkcija(jezik: string) {
  if (!veljavenJezik(jezik)) return;
  (await cookies()).set(JEZIK_PISKOTEK, jezik, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 365 * 24 * 60 * 60,
    path: "/",
  });
  const u = await trenutniUporabnik();
  if (u) await (await podatki()).nastaviJezik(u.id, jezik);
}
