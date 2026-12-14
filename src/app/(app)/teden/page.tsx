import { redirect } from "next/navigation";

// Tedenski pogled je zdaj plan dela na »/«; stari naslovi in zaznamki vodijo tja.
export default async function Teden({ searchParams }: PageProps<"/teden">) {
  const { od } = await searchParams;
  redirect(typeof od === "string" ? `/?od=${encodeURIComponent(od)}` : "/");
}
