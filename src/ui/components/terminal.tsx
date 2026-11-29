import { useId, type ReactNode } from "react";

export function Panel({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className={className}>
      <div className="rounded-[1.1rem] border-[5px] border-double border-plum/80 px-4 py-5 sm:px-6 sm:py-6">
        <h2 id={titleId} className="mb-2 text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
        {children}
      </div>
    </section>
  );
}

export function Stat({ announcement, children }: { announcement?: string; children: ReactNode }) {
  return (
    <p className="my-3 break-words font-ledger text-[clamp(3rem,10vw,8.5rem)] leading-[0.95] tracking-[-0.075em] text-plum tabular-nums sm:my-5">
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
        <tbody className="divide-y divide-rule/60 [&_td]:px-2 [&_td]:py-2.5 [&_td]:font-mono">{children}</tbody>
      </table>
    </div>
  );
}

export function TraceTree({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <details className={`border-y border-rule py-3 ${className ?? ""}`}>
      <summary className="cursor-pointer font-medium text-plum underline-offset-4 hover:underline">{label}</summary>
      <div className="mt-3 pl-4">{children}</div>
    </details>
  );
}
