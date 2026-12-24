import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { NavProgress } from "@/components/NavProgress";
import "./globals.css";

const jakarta = localFont({
  src: [
    { path: "../assets/fonts/PlusJakartaSans-400.ttf", weight: "400", style: "normal" },
    { path: "../assets/fonts/PlusJakartaSans-500.ttf", weight: "500", style: "normal" },
    { path: "../assets/fonts/PlusJakartaSans-600.ttf", weight: "600", style: "normal" },
    { path: "../assets/fonts/PlusJakartaSans-700.ttf", weight: "700", style: "normal" },
    { path: "../assets/fonts/PlusJakartaSans-800.ttf", weight: "800", style: "normal" },
  ],
  display: "swap",
  variable: "--font-jakarta",
});

const grotesk = localFont({
  src: [
    { path: "../assets/SpaceGrotesk-500.ttf", weight: "500", style: "normal" },
    { path: "../assets/SpaceGrotesk-700.ttf", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-grotesk",
});

export const metadata: Metadata = {
  title: {
    default: "Tattah Cloud — Deploy your app from Ghana",
    template: "%s — Tattah Cloud",
  },
  description:
    "Push to GitHub. Tattah Cloud builds and deploys your apps, databases and domains — billed in cedis with Paystack card or MoMo.",
  applicationName: "Tattah Cloud",
  authors: [{ name: "Tattah Technologies" }],
  creator: "Tattah Technologies",
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any" }],
    apple: [{ url: "/apple-touch-icon.png", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#07080c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${jakarta.variable} ${grotesk.variable} antialiased`}>
        <NavProgress />
        {children}
      </body>
    </html>
  );
}
