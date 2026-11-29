"use client";

import Link from "next/link";
import { useEffect, useRef, type PointerEvent } from "react";
import { advanceDockSpring } from "./dockSpring";

const views = ["Tax", "Harvest", "Debt", "Audit"] as const;
type View = (typeof views)[number];

export function WorkspaceDock({
  active,
  routes = { Tax: "/" },
}: {
  active: View;
  routes?: Partial<Record<View, string>>;
}) {
  const drop = useRef<HTMLSpanElement>(null);
  const animation = useRef({
    frame: 0,
    lastTime: 0,
    x: { position: 0, velocity: 0 },
    press: { position: 0, velocity: 0 },
    targetX: 0,
    targetPress: 0,
  });

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const state = animation.current;

    function reset() {
      cancelAnimationFrame(state.frame);
      Object.assign(state, {
        frame: 0, lastTime: 0, targetX: 0, targetPress: 0,
        x: { position: 0, velocity: 0 }, press: { position: 0, velocity: 0 },
      });
      drop.current?.style.removeProperty("transform");
    }

    motion.addEventListener("change", reset);
    return () => {
      motion.removeEventListener("change", reset);
      reset();
    };
  }, [active]);

  function moveDrop(targetX: number, targetPress: number) {
    const element = drop.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const state = animation.current;
    state.targetX = targetX;
    state.targetPress = targetPress;
    if (state.frame) {
      return;
    }

    function tick(time: number) {
      const elapsed = (time - (state.lastTime || time)) / 1000;
      state.lastTime = time;
      state.x = advanceDockSpring(state.x, state.targetX, elapsed);
      state.press = advanceDockSpring(state.press, state.targetPress, elapsed);

      const settled = Math.abs(state.x.position - state.targetX) < 0.02
        && Math.abs(state.x.velocity) < 0.2
        && Math.abs(state.press.position - state.targetPress) < 0.001
        && Math.abs(state.press.velocity) < 0.02;
      const x = settled ? state.targetX : state.x.position;
      const compression = settled ? state.targetPress : state.press.position;
      const stretch = settled ? 0 : Math.min(Math.abs(state.x.velocity) * 0.0006, 0.025);

      if (drop.current) {
        const widthScale = 1 + compression * 0.04 + stretch;
        const heightScale = 1 - compression * 0.13 - stretch;
        drop.current.style.transform = `translateX(${x}px) scale(${widthScale}, ${heightScale})`;
      }
      if (settled) {
        state.x = { position: x, velocity: 0 };
        state.press = { position: compression, velocity: 0 };
        state.frame = 0;
        state.lastTime = 0;
      } else {
        state.frame = requestAnimationFrame(tick);
      }
    }

    state.frame = requestAnimationFrame(tick);
  }

  function trackPointer(event: PointerEvent<HTMLAnchorElement>, pressed: boolean) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const offset = (event.clientX - bounds.left) / bounds.width - 0.5;
    const shift = event.pointerType === "touch" ? 0 : Math.max(-4, Math.min(4, offset * 8));
    moveDrop(shift, pressed ? 1 : 0);
  }

  return (
    <nav
      aria-label="Workspace views"
      className="ledger-dock fixed left-1/2 z-10 max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full border border-plum/45 bg-paper p-1 md:p-1.5"
    >
      <ul className="flex items-center justify-center gap-0.5 sm:gap-1">
        {views.map((view) => {
          const href = routes[view];
          const current = view === active;
          return (
            <li key={view}>
              {href ? (
                <Link
                  aria-current={current ? "page" : undefined}
                  prefetch={false}
                  href={href}
                  className="ledger-dock-item relative isolate rounded-full border border-transparent text-sm font-semibold text-plum aria-[current=page]:text-sheet md:text-base"
                  onPointerMove={current ? (event) => trackPointer(event, event.buttons === 1) : undefined}
                  onPointerDown={current ? (event) => { if (event.button === 0) trackPointer(event, true); } : undefined}
                  onPointerUp={current ? (event) => trackPointer(event, false) : undefined}
                  onPointerLeave={current ? () => moveDrop(0, 0) : undefined}
                  onPointerCancel={current ? () => moveDrop(0, 0) : undefined}
                >
                  {current && <span ref={drop} className="ledger-dock-drop" aria-hidden="true" />}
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
