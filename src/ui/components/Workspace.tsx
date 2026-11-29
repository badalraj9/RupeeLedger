"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { WorkspaceDock } from "./WorkspaceDock";
import { workspaceViews } from "./workspaceViews";

export function Workspace({ tax }: { tax: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const normalizedPath = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const view = workspaceViews.find(({ path }) => path === normalizedPath) ?? workspaceViews[0];

  return (
    <>
      {view.name === "Tax" ? tax : (
        <main className="ledger-content">
          <h1 className="font-ledger text-4xl font-semibold text-plum">{view.name}</h1>
          <p className="mt-3 text-base text-muted-ink">Yet to be made.</p>
        </main>
      )}
      <WorkspaceDock active={view.name} />
    </>
  );
}
