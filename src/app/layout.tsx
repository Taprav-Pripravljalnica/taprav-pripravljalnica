import type { Metadata, Viewport } from "next";
import { Fira_Sans, Fira_Sans_Condensed } from "next/font/google";
import "./globals.css";
import { JezikPonudnik } from "@/components/jezik";
import { trenutniJezik } from "@/lib/jezik";

const fira = Fira_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "600", "700"], variable: "--font-fira" });
const firaCond = Fira_Sans_Condensed({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "700", "800"],
  variable: "--font-fira-cond",
});

export const metadata: Metadata = {
  title: "Taprav Pripravljalnica",
  description: "Plan dela, recepti, merilni listi in odpisi za pripravljalnico Taprav.",
  appleWebApp: { capable: true, title: "Pripravljalnica", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const jezik = await trenutniJezik();
  return (
    <html lang={jezik} className={`h-full antialiased ${fira.variable} ${firaCond.variable}`}>
      <body className="min-h-full flex flex-col">
        <JezikPonudnik jezik={jezik}>{children}</JezikPonudnik>
      </body>
    </html>
  );
}
