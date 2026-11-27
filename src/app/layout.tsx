import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { SourceProtection } from "@/views/components/source-protection";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "OTHERSPACE — A world of people. Beyond borders.",
  description:
    "Meet strangers, exchange perspectives, and discover conversations beyond your everyday world. A free, global, anonymous chat platform.",
  keywords: [
    "OTHERSPACE", "anonymous chat", "global chat", "online community",
    "chatrooms", "international chat", "no registration chat",
  ],
  authors: [{ name: "OTHERSPACE" }],
  icons: { icon: "/logo.svg" },
  openGraph: {
    title: "OTHERSPACE — A world of people. Beyond borders.",
    description: "Meet strangers, exchange perspectives, and discover conversations beyond your everyday world.",
    siteName: "OTHERSPACE",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "OTHERSPACE",
    description: "A world of people. Beyond borders.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <body
        className={`${inter.variable} ${manrope.variable} antialiased`}
      >
        <div className="os-ambient" aria-hidden>
          <div className="os-grid-overlay" />
        </div>
        <SourceProtection>
          {children}
        </SourceProtection>
        <Toaster />
        <SonnerToaster position="bottom-right" theme="dark" />
      </body>
    </html>
  );
}
