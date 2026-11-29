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
      className="ledger-dock fixed left-1/2 z-10 max-w-[calc(100%-1rem)] -translate-x-1/2 rounded-full border border-plum/40 bg-sheet px-1.5 py-1.5"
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
                  className="flex min-h-11 items-center rounded-full px-2.5 text-sm font-medium text-plum underline-offset-4 hover:underline aria-[current=page]:bg-stamp aria-[current=page]:font-bold sm:px-4"
                >
                  {view}
                </Link>
              ) : (
                <span role="link" aria-disabled="true" className="flex min-h-11 items-center px-2.5 text-sm text-muted-ink sm:px-4">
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
