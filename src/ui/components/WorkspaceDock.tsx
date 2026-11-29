import Link from "next/link";

const views = ["Tax", "Harvest", "Debt", "Audit"] as const;
type View = (typeof views)[number];

export function WorkspaceDock({
  active,
  routes = { Tax: "/" },
}: {
  active: View;
  routes?: Partial<Record<View, string>>;
}) {
  return (
    <nav
      aria-label="Workspace views"
      className="ledger-dock fixed left-1/2 z-10 max-w-[calc(100%-1rem)] -translate-x-1/2 rounded-full border border-plum/55 bg-paper p-1.5 md:px-2"
    >
      <ul className="flex items-center justify-center gap-0.5 sm:gap-1">
        {views.map((view) => {
          const href = routes[view];
          return (
            <li key={view}>
              {href ? (
                <Link
                  aria-current={view === active ? "page" : undefined}
                  prefetch={false}
                  href={href}
                  className="ledger-dock-item rounded-full border border-transparent text-sm font-medium text-plum underline-offset-4 hover:underline aria-[current=page]:border-plum/50 aria-[current=page]:bg-sheet aria-[current=page]:font-bold md:text-base"
                >
                  {view}
                </Link>
              ) : (
                <span role="link" aria-disabled="true" className="ledger-dock-item text-sm text-muted-ink md:text-base">
                  {view}<span className="sr-only"> unavailable</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
