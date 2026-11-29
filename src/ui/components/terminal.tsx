import { useId, type ReactNode } from "react";

export function Panel({
  title,
  className,
  engraved = false,
  children,
}: {
  title: string;
  className?: string;
  engraved?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className={className}>
      <div className={`px-4 py-5 max-[22rem]:py-4 sm:px-6 lg:px-7 lg:py-7 ${engraved ? "ledger-household pb-[1.625rem] max-[22rem]:pb-5 lg:pb-[2.125rem]" : "rounded-2xl border-[6px] border-double border-plum/85 bg-sheet lg:border-[8px]"}`}>
        <h2 id={titleId} className="mb-4 font-ledger text-[1.375rem] leading-tight font-semibold text-plum lg:mb-5 lg:text-[1.85rem]">{title}</h2>
        {children}
      </div>
    </section>
  );
}

export function Stat({ announcement, children }: { announcement?: string; children: ReactNode }) {
  return (
    <p className="ledger-amount ledger-headline break-words">
      {announcement ? <><span aria-hidden="true">{children}</span><span className="sr-only">{announcement}</span></> : children}
    </p>
  );
}

export function Table({
  caption,
  columnHeaders,
  children,
}: {
  caption: string;
  columnHeaders: readonly string[];
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="mb-2 text-left font-semibold">{caption}</caption>
        <thead className="border-b border-rule text-muted-ink">
          <tr>
            {columnHeaders.map((header) => <th key={header} scope="col" className="px-2 py-2.5">{header}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule/60 [&_td]:px-2 [&_td]:py-2.5 [&_td]:font-mono [&_td]:tabular-nums">{children}</tbody>
      </table>
    </div>
  );
}

export function TraceTree({
  label,
  className,
  indexTab = false,
  children,
}: {
  label: string;
  className?: string;
  indexTab?: boolean;
  children: ReactNode;
}) {
  return (
    <details className={`ledger-disclosure ${indexTab ? "ledger-disclosure-tab" : "border-y border-rule"} ${className ?? ""}`}>
      <summary className={`flex min-h-12 cursor-pointer items-center justify-between py-3 text-sm font-semibold text-plum ${indexTab ? "gap-2.5 ps-4 pe-2.5" : "gap-3 px-2"}`}>
        {label}
        {indexTab && <span aria-hidden="true" className="ledger-disclosure-seal" />}
      </summary>
      <div className="px-2 pt-1 pb-4 text-sm leading-relaxed text-muted-ink">{children}</div>
    </details>
  );
}
