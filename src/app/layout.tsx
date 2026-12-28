import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { JezikPonudnik } from "@/components/jezik";
import { trenutniJezik } from "@/lib/jezik";
import { SEJA_PISKOTEK, trenutniUporabnik } from "@/lib/seja";
import { Prevajanje } from "./(app)/recepti/prevajanje";

const osnovna = Atkinson_Hyperlegible({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], variable: "--font-osnovna" });

export const metadata: Metadata = {
  title: "Taprav Pripravljalnica",
  description: "Plan dela, recepti, merilni listi in odpisi za pripravljalnico Taprav.",
  appleWebApp: { capable: true, title: "Pripravljalnica", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const jezik = await trenutniJezik();
  const u = (await cookies()).has(SEJA_PISKOTEK) ? await trenutniUporabnik() : null;
  return (
    <html lang={jezik} className={`h-full antialiased ${osnovna.variable}`}>
      <body className="min-h-full flex flex-col">
        <JezikPonudnik jezik={jezik}>
          {u?.vloga === "admin" && <Prevajanje key={u.id} />}
          {children}
        </JezikPonudnik>
      </body>
    </html>
  );
}
