import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible } from "next/font/google";
import "./globals.css";
import { JezikPonudnik } from "@/components/jezik";
import { trenutniJezik } from "@/lib/jezik";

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
  return (
    <html lang={jezik} className={`h-full antialiased ${osnovna.variable}`}>
      <body className="min-h-full flex flex-col">
        <JezikPonudnik jezik={jezik}>{children}</JezikPonudnik>
      </body>
    </html>
  );
}
