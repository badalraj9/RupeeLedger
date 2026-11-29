import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "RupeeLedger",
  description: "An educational calculator for Indian household financial decisions.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">
        <header className="border-b border-rule">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
            <span className="font-semibold text-plum">₹ RupeeLedger</span>
            <span className="text-xs font-semibold tracking-wide text-plum">NOT TAX ADVICE</span>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
