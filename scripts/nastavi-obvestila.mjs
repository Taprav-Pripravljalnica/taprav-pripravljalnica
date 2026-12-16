// Naredi ključe za potisna obvestila in jih da v odložišče (na zaslon in na disk se ne zapišejo).
// Zagon: node scripts/nastavi-obvestila.mjs
import { createECDH, randomBytes } from "node:crypto";
import { execSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

const vOdlozisce = (s) => execSync(process.platform === "darwin" ? "pbcopy" : "clip", { input: s });
const rl = createInterface({ input: process.stdin, output: process.stdout });

const vnos = (await rl.question("Naslov spletne aplikacije (Enter = pripravljalnica-ecru.vercel.app): ")) || "pripravljalnica-ecru.vercel.app";
const domena = vnos.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
if (!/^[a-z0-9.-]+\.[a-z]+$/i.test(domena)) {
  console.log("To ni videti kot naslov. Zaženi znova.");
  process.exit(1);
}

const ecdh = createECDH("prime256v1");
ecdh.generateKeys();
const zasebni = Buffer.alloc(32);
const k = ecdh.getPrivateKey();
k.copy(zasebni, 32 - k.length); // ključ mora imeti točno 32 bajtov
const skrivnost = randomBytes(32).toString("base64url");

vOdlozisce(
  `NEXT_PUBLIC_VAPID_JAVNI=${ecdh.getPublicKey("base64url")}\nVAPID_ZASEBNI=${zasebni.toString("base64url")}\nPUSH_SKRIVNOST=${skrivnost}\n`,
);
console.log("\n1. Vercel > projekt > Settings > Environment Variables: klikni v polje Key, pritisni Ctrl+V, nato Save.");
await rl.question("   Ko je shranjeno, pritisni Enter. ");

vOdlozisce(`create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('obvestila', '* * * * *', $$
  select net.http_post(
    url := 'https://${domena}/api/obvestila',
    headers := jsonb_build_object('Authorization', 'Bearer ${skrivnost}'),
    timeout_milliseconds := 30000
  );
$$);
`);
console.log("\n2. Supabase > SQL Editor > nova poizvedba: Ctrl+V, nato Run.");
await rl.question("   Ko uspe, pritisni Enter. ");
vOdlozisce(" ");
console.log("\nKončano (odložišče je počiščeno). Na Vercelu še Deployments > zadnja objava > Redeploy.");
rl.close();
