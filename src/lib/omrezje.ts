import { unstable_rethrow } from "next/navigation";

/** Klic strežniške akcije, ki ob izpadu povezave ne zruši zaslona: vrne `null`, vpisano ostane na zaslonu. */
export async function brezRusenja<T>(klic: () => Promise<T>): Promise<T | null> {
  try {
    return await klic();
  } catch (e) {
    unstable_rethrow(e); // preusmeritve in druge notranje napake Next.js morajo naprej
    return null;
  }
}
