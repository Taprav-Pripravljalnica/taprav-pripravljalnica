import { timingSafeEqual } from "node:crypto";
import { sendNotification, setVapidDetails } from "web-push";
import { posljiObvestila } from "@/lib/obvestila-streznik";

/**
 * Kliče jo urnik v Supabase vsako minuto (glej PREDAJA.md). Brez prave
 * skrivnosti ne naredi ničesar.
 */
export async function POST(zahteva: Request) {
  const { PUSH_SKRIVNOST, NEXT_PUBLIC_VAPID_JAVNI: javni, VAPID_ZASEBNI: zasebni } = process.env;
  if (!PUSH_SKRIVNOST || !javni || !zasebni) return new Response(null, { status: 404 });
  const dano = Buffer.from(zahteva.headers.get("authorization") ?? "");
  const prav = Buffer.from(`Bearer ${PUSH_SKRIVNOST}`);
  if (dano.length !== prav.length || !timingSafeEqual(dano, prav)) return new Response(null, { status: 401 });

  // Naslov je samo kontakt za storitev obvestil, ne pošiljatelj.
  setVapidDetails("https://github.com/Taprav-Pripravljalnica/taprav-pripravljalnica", javni, zasebni);
  const poslano = await posljiObvestila(Date.now(), async (n, o) => {
    try {
      await sendNotification(
        { endpoint: n.endpoint, keys: { p256dh: n.p256dh, auth: n.auth } },
        JSON.stringify(o),
        { urgency: "high", TTL: 3600, timeout: 5000 },
      );
      return true;
    } catch (e) {
      const koda = (e as { statusCode?: number }).statusCode;
      if (koda === 404 || koda === 410) return false;
      console.error("Obvestilo ni bilo poslano:", koda ?? e);
      return true;
    }
  });
  return Response.json({ poslano });
}
