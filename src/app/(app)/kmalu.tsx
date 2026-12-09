import { besedila } from "@/lib/jezik";

/** Prazen zaslon zavihka, ki še ni zgrajen. */
export async function Kmalu({ naslov }: { naslov: string }) {
  const B = await besedila();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{naslov}</h1>
      <p className="text-xl text-gray-600">{B.kmalu}</p>
    </section>
  );
}
