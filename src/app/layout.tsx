import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Zo Cloud — Deploy your app from Ghana",
  description: "Push to GitHub. Zo Cloud builds and deploys your apps, databases and domains — billed in cedis with Paystack card or MoMo.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
