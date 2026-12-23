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
  const { stanje, vklopi } = useObvestila();

  if (stanje === "skrito" || stanje === "vklopljeno") return null;
  if (stanje === "zavrnjeno") return <p className={className}>{B.obvestila.zavrnjeno}</p>;
  return (
    <button type="button" onClick={vklopi} className={className}>
      <BellRing size={22} aria-hidden /> {stanje === "napaka" ? B.obvestila.napaka : B.obvestila.vklopi}
    </button>
  );
}

const NE_ZDAJ = "obvestila-ne-zdaj";

/** Okno ob odprtju aplikacije, dokler na tej napravi obvestila niso vklopljena ali oseba ne izbere »Ne zdaj«. */
export function VabiloObvestil() {
  const B = useB();
  const { stanje, vklopi } = useObvestila();
  const [zaprto, setZaprto] = useState(false);

  // »skrito« velja tudi, dokler ni preverjeno, zato se okno na strežniku nikoli ne izriše.
  if (zaprto || (stanje !== "vklopi" && stanje !== "napaka") || localStorage.getItem(NE_ZDAJ)) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 md:items-center">
      <div role="dialog" aria-modal="true" aria-label={B.obvestila.vabiloNaslov} className="flex w-full max-w-xl flex-col gap-4 rounded-t-3xl bg-white p-4 md:rounded-3xl">
        <h2 className="text-2xl font-bold">{B.obvestila.vabiloNaslov}</h2>
        <p className="text-lg">{B.obvestila.vabiloBesedilo}</p>
        <button type="button" onClick={vklopi} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-green-800 px-4 text-xl font-bold text-white active:bg-green-900">
          <BellRing size={24} aria-hidden /> {stanje === "napaka" ? B.obvestila.napaka : B.obvestila.vklopi}
        </button>
        <button
          type="button"
          onClick={() => {
            localStorage.setItem(NE_ZDAJ, "1");
            setZaprto(true);
          }}
          className="min-h-14 rounded-2xl bg-gray-200 px-4 text-lg font-bold active:bg-gray-300"
        >
          {B.obvestila.neZdaj}
        </button>
      </div>
    </div>
  );
}

function useObvestila() {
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

  return { stanje, vklopi };
}
