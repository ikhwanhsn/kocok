import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { LocaleProvider } from "@/i18n/provider";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const description =
  "Run your arisan without blind trust. Every contribution is recorded on-chain and every draw is verifiable — transparent community savings circles, settled in USDC on Solana.";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://kocok.vercel.app"
  ),
  title: {
    default: "KOCOK — Arisan, without blind trust",
    template: "%s · KOCOK",
  },
  description,
  applicationName: "KOCOK",
  openGraph: {
    type: "website",
    siteName: "KOCOK",
    title: "KOCOK — Arisan, without blind trust",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "KOCOK — Arisan, without blind trust",
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body
        className={`${jakarta.variable} min-h-full bg-background font-sans text-foreground antialiased`}
      >
        <LocaleProvider>{children}</LocaleProvider>
        <Toaster
          position="bottom-center"
          richColors
          closeButton
          toastOptions={{
            className: "font-sans",
          }}
        />
      </body>
    </html>
  );
}