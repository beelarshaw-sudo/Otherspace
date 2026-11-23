import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "OTHERSPACE — The world is closer than you think.",
  description:
    "OTHERSPACE is a global anonymous chat platform. Meet strangers, discover perspectives, and find conversations that make the world feel smaller.",
  keywords: [
    "OTHERSPACE", "anonymous chat", "global chat", "online community",
    "chatrooms", "international chat", "no registration chat",
  ],
  authors: [{ name: "OTHERSPACE" }],
  icons: { icon: "/logo.svg" },
  openGraph: {
    title: "OTHERSPACE — The world is closer than you think.",
    description: "Meet strangers. Discover perspectives. Find conversations that make the world feel smaller.",
    siteName: "OTHERSPACE",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "OTHERSPACE",
    description: "The world is closer than you think.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <div className="os-ambient" aria-hidden>
          <div className="os-grid-overlay" />
          <div className="os-glow" style={{ width: 360, height: 360, top: -80, right: 60, background: 'rgba(139, 124, 255, 0.18)' }} />
          <div className="os-glow" style={{ width: 280, height: 280, bottom: -40, left: 100, background: 'rgba(67, 217, 255, 0.16)', animationDelay: '4s' }} />
        </div>
        {children}
        <Toaster />
        <SonnerToaster position="bottom-right" theme="dark" />
      </body>
    </html>
  );
}
