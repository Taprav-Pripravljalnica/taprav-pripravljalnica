import type { Metadata, Viewport } from "next";
import "./globals.css";
import { JezikPonudnik } from "@/components/jezik";
import { trenutniJezik } from "@/lib/jezik";

export const metadata: Metadata = {
  title: "Taprav Pripravljalnica",
  description: "Plan dela, recepti, merilni listi in odpisi za pripravljalnico Taprav.",
  appleWebApp: { capable: true, title: "Pripravljalnica", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#14532d",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const jezik = await trenutniJezik();
  return (
    <html lang={jezik} className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <JezikPonudnik jezik={jezik}>{children}</JezikPonudnik>
      </body>
    </html>
  );
}
