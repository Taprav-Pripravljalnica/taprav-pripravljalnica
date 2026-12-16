"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { useB } from "@/components/jezik";
import { shraniNarocninoAkcija } from "@/app/obvestila-akcije";

const JAVNI = process.env.NEXT_PUBLIC_VAPID_JAVNI;

function vBajte(kljuc: string) {
  const b = atob(kljuc.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (z) => z.charCodeAt(0));
}

/** Naroči to napravo in jo pripiše prijavljenemu (tudi po menjavi osebe na isti napravi). */
async function naroci() {
  await navigator.serviceWorker.register("/sw.js");
  const sw = await navigator.serviceWorker.ready;
  const n = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vBajte(JAVNI!) });
  const k = n.toJSON();
  await shraniNarocninoAkcija({ endpoint: n.endpoint, p256dh: k.keys?.p256dh ?? "", auth: k.keys?.auth ?? "" });
}

/**
 * Gumb »Vklopi obvestila«. Skrit, če strežnik nima ključev ali jih naprava ne podpira
 * (iPhone jih podpira šele, ko je aplikacija dodana na domači zaslon).
 */
export function PotisnaObvestila({ className }: { className: string }) {
  const B = useB();
  const [stanje, setStanje] = useState<"skrito" | "vklopi" | "vklopljeno" | "zavrnjeno" | "napaka">("skrito");

  useEffect(() => {
    if (!JAVNI || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    // shortcut: po odjavi naprava še dobiva obvestila zadnje osebe, dokler se ne prijavi druga.
    const preveri = async () => {
      if (Notification.permission === "denied") return setStanje("zavrnjeno");
      if (Notification.permission !== "granted") return setStanje("vklopi");
      await naroci();
      setStanje("vklopljeno");
    };
    preveri().catch(() => setStanje("napaka"));
  }, []);

  async function vklopi() {
    try {
      if ((await Notification.requestPermission()) !== "granted") return setStanje("zavrnjeno");
      await naroci();
      setStanje("vklopljeno");
    } catch {
      setStanje("napaka");
    }
  }

  if (stanje === "skrito" || stanje === "vklopljeno") return null;
  if (stanje === "zavrnjeno") return <p className={className}>{B.obvestila.zavrnjeno}</p>;
  return (
    <button type="button" onClick={vklopi} className={className}>
      <BellRing size={22} aria-hidden /> {stanje === "napaka" ? B.obvestila.napaka : B.obvestila.vklopi}
    </button>
  );
}
