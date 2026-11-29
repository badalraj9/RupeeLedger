import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "RupeeLedger",
  description: "An educational calculator for Indian household financial decisions.",
  icons: { icon: "/art/rosette.png" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body className="min-h-screen bg-paper font-sans text-ink antialiased md:p-4 lg:p-6">
        <div className="ledger-perimeter min-h-[calc(100dvh-3rem)] bg-sheet">
          <div className="mx-auto max-w-[90rem] px-4 sm:px-8 md:px-11 lg:px-16">
            <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-rule py-5 sm:py-6 md:pt-8">
              <div className="flex items-center gap-3 text-plum">
                <span className="text-3xl leading-none tracking-tight"><strong>Rupee</strong>Ledger</span>
                <span className="relative grid size-10 shrink-0 place-items-center" aria-hidden="true">
                  <Image src="/art/rosette.png" alt="" width={40} height={40} unoptimized />
                  <span className="absolute text-base font-semibold">₹</span>
                </span>
              </div>
              <p className="text-sm leading-tight sm:border-l sm:border-rule sm:pl-5">
                <span className="text-xs tracking-wide text-muted-ink sm:block sm:uppercase">Tax year</span>{" "}
                <span className="font-mono">2026–27</span>
              </p>
              <p className="text-xs font-semibold tracking-widest text-plum sm:ml-auto">NOT TAX ADVICE</p>
            </header>
            {children}
          </div>
        </div>
      </body>
    </html>
  );
}
