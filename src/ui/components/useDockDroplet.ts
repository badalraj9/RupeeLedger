import { useCallback, useLayoutEffect, useRef } from "react";
import { advanceDockSpring, type DockSpringState } from "./dockSpring";
import type { WorkspaceView } from "./workspaceViews";

const channels = ["center", "width", "press"] as const;
type Channel = (typeof channels)[number];
type Targets = Record<Channel, number>;

function rest(position = 0): DockSpringState {
  return { position, velocity: 0 };
}

export function useDockDroplet(active: WorkspaceView) {
  const rail = useRef<HTMLElement>(null);
  const drop = useRef<HTMLSpanElement>(null);
  const animation = useRef({
    frame: 0,
    lastTime: 0,
    base: { center: 0, width: 0, press: 0 },
    targets: { center: 0, width: 0, press: 0 },
    springs: { center: rest(), width: rest(), press: rest() },
  });

  const retarget = useCallback((targets: Targets, snap = false) => {
    const state = animation.current;
    const element = drop.current;
    if (!element) return;
    state.targets = targets;

    function draw(
      element: HTMLSpanElement,
      { center, width, press }: Record<Channel, DockSpringState>,
    ) {
      const stretch = Math.min(Math.abs(center.velocity) * 0.0002, 0.12);
      element.style.width = `${width.position}px`;
      element.style.transform = `translateX(${center.position - width.position / 2}px) scale(${1 + press.position * 0.04 + stretch}, ${1 - press.position * 0.13 - stretch})`;
    }

    function settle() {
      state.frame = 0;
      state.lastTime = 0;
      for (const channel of channels) state.springs[channel] = rest(state.targets[channel]);
    }

    if (snap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cancelAnimationFrame(state.frame);
      settle();
      draw(element, state.springs);
      return;
    }
    if (state.frame) return;

    function tick(time: number) {
      if (!drop.current) return;
      const elapsed = (time - (state.lastTime || time)) / 1000;
      state.lastTime = time;
      for (const channel of channels) {
        state.springs[channel] = advanceDockSpring(state.springs[channel], state.targets[channel], elapsed);
      }
      const settled = channels.every((channel) => {
        const tolerance = channel === "press" ? 0.001 : 0.02;
        return Math.abs(state.springs[channel].position - state.targets[channel]) < tolerance
          && Math.abs(state.springs[channel].velocity) < tolerance * 10;
      });

      if (settled) settle();
      else state.frame = requestAnimationFrame(tick);
      draw(drop.current, state.springs);
    }

    state.frame = requestAnimationFrame(tick);
  }, []);

  useLayoutEffect(() => {
    const nav = rail.current;
    const link = nav?.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!nav || !link) return;
    const state = animation.current;

    function measure() {
      if (!nav || !link) return null;
      const bounds = link.getBoundingClientRect();
      return {
        center: bounds.left + bounds.width / 2 - nav.getBoundingClientRect().left - nav.clientLeft,
        width: bounds.width - 4,
        press: 0,
      };
    }

    const initial = measure();
    if (!initial) return;
    retarget(initial, state.base.width === 0);
    state.base = initial;
    nav.dataset.dropPositioned = "";

    const observer = new ResizeObserver(() => {
      const next = measure();
      if (!next || (next.center === state.base.center && next.width === state.base.width)) return;
      state.base = next;
      retarget(next, true);
    });
    observer.observe(nav);
    observer.observe(link);
    return () => observer.disconnect();
  }, [active, retarget]);

  useLayoutEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const state = animation.current;
    const reset = () => retarget(state.base, true);
    motion.addEventListener("change", reset);
    return () => {
      motion.removeEventListener("change", reset);
      cancelAnimationFrame(state.frame);
      state.frame = 0;
      state.lastTime = 0;
    };
  }, [retarget]);

  function nudge(shift: number, press: number) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { base } = animation.current;
    retarget({ ...base, center: base.center + shift, press });
  }

  return { rail, drop, nudge };
}
