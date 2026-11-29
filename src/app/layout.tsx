import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "RupeeLedger",
  description: "An educational calculator for Indian household financial decisions.",
  icons: { icon: "/art/rosette.png" },
};

export const viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <head>
        <link rel="preload" as="image" href="/art/mural-desktop.webp" media="(min-width: 48rem)" />
        <link rel="preload" as="image" href="/art/mural-mobile.webp" media="(width < 48rem)" />
      </head>
      <body className="min-h-screen bg-paper font-sans text-ink antialiased md:py-3">
        <div className="ledger-perimeter">
          <div className="ledger-sheet mx-auto max-w-[90rem]">
            <header className="ledger-header grid items-center gap-x-5 gap-y-2.5 border-b border-rule pb-4 max-[22rem]:pb-2 md:pb-5">
              <div className="flex items-center gap-2.5 text-plum">
                <span className="font-ledger text-[clamp(1.75rem,3.5vw,2.25rem)] leading-none font-semibold tracking-[-0.045em]">RupeeLedger</span>
                <span className="relative grid size-9 shrink-0 place-items-center md:size-10" aria-hidden="true">
                  <Image src="/art/rosette.png" alt="" width={40} height={40} loading="eager" unoptimized />
                  <span className="absolute text-base font-semibold">₹</span>
                </span>
              </div>
              <p className="ledger-tax-year flex items-baseline gap-x-2 text-xs leading-tight text-plum md:grid md:justify-items-center md:gap-y-1">
                <span className="text-[0.625rem] font-semibold tracking-[0.13em] text-muted-ink uppercase">Tax year</span>{" "}
                <span className="font-mono text-[0.8125rem] font-medium tabular-nums">2026–27</span>
              </p>
              <p className="ledger-disclaimer justify-self-end text-[0.625rem] font-bold tracking-[0.12em] text-plum sm:text-xs">NOT TAX ADVICE</p>
            </header>
            {children}
          </div>
        </div>
      </body>
    </html>
  );
}
