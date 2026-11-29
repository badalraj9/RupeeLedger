"use client";

import type { MouseEvent, PointerEvent } from "react";
import { useDockDroplet } from "./useDockDroplet";
import { workspaceViews, type WorkspaceView } from "./workspaceViews";

export function WorkspaceDock({ active }: { active: WorkspaceView }) {
  const { rail, drop, nudge } = useDockDroplet(active);

  function trackPointer(event: PointerEvent<HTMLAnchorElement>, pressed: boolean) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const offset = (event.clientX - bounds.left) / bounds.width - 0.5;
    const shift = event.pointerType === "touch" ? 0 : Math.max(-4, Math.min(4, offset * 8));
    nudge(shift, pressed ? 1 : 0);
  }

  function changeView(event: MouseEvent<HTMLAnchorElement>, path: string, current: boolean) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!current) {
      // R-505: the App Router syncs usePathname with native history without fetching a route.
      window.history.pushState(null, "", path);
    }
  }

  return (
    <nav
      ref={rail}
      aria-label="Workspace views"
      className="ledger-dock fixed left-1/2 z-10 isolate max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full p-1 md:p-1.5"
    >
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <filter id="workspace-dock-refraction" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
          <feImage href="/art/dock-refraction.png" preserveAspectRatio="none" x="0" y="0" width="1" height="1" result="lens" />
          <feDisplacementMap in="SourceGraphic" in2="lens" scale="0.22" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <span ref={drop} className="ledger-dock-drop" aria-hidden="true" />
      <ul className="flex items-center justify-center gap-0.5 sm:gap-1">
        {workspaceViews.map(({ name, path }) => {
          const current = name === active;
          return (
            <li key={name}>
              <a
                aria-current={current ? "page" : undefined}
                href={path}
                className="ledger-dock-item relative rounded-full border border-transparent text-sm font-semibold text-plum md:text-base"
                onClick={(event) => changeView(event, path, current)}
                onPointerMove={current ? (event) => trackPointer(event, event.buttons === 1) : undefined}
                onPointerDown={current ? (event) => { if (event.button === 0) trackPointer(event, true); } : undefined}
                onPointerUp={current ? (event) => trackPointer(event, false) : undefined}
                onPointerLeave={current ? () => nudge(0, 0) : undefined}
                onPointerCancel={current ? () => nudge(0, 0) : undefined}
              >
                {name}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
