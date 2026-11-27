import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "KOCOK — Arisan, Tanpa Perlu Sekadar Percaya",
    template: "%s · KOCOK",
  },
  description:
    "Kelola arisan bersama dengan lebih transparan. Setiap kontribusi tercatat, setiap pengundian dapat diverifikasi. Transparent community savings, powered by Solana.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="h-full">
      <body
        className={`${jakarta.variable} min-h-full bg-background font-sans text-foreground antialiased`}
      >
        {children}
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