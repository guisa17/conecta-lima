import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";

export type Level = 0 | 1 | 2;
// `peek` is the share of the screen that the middle level shows. Zero keeps
// it at the header and the tabs.
export function useSheet(
  level: Level,
  change: (level: Level) => void,
  peek = 0,
) {
  const ref = useRef<HTMLElement>(null);
  const position = useRef(0);
  const animation = useRef<Animation | null>(null);
  function stop() {
    if (!animation.current || !ref.current) return;
    const current = new DOMMatrixReadOnly(
      getComputedStyle(ref.current).transform,
    ).m42;
    animation.current.cancel();
    animation.current = null;
    setY(current);
  }
  function setY(value: number) {
    position.current = value;
    if (ref.current)
      ref.current.style.transform = "translate3d(0," + value + "px,0)";
  }
  const [sizes, set] = useState({ full: 0, mini: 0, normal: 0 });
  const { full, mini, normal } = sizes;
  const stops = [full - mini, full - normal, 0];
  const drag = useRef<{
    pointer: number;
    x: number;
    axis: "x" | "y" | null;
    start: number;
    offset: number;
    last: number;
    time: number;
    speed: number;
  } | null>(null);
  const moved = useRef(false);
  useLayoutEffect(() => {
    const sheet = ref.current!;
    const head = sheet.querySelector<HTMLElement>(".summary")!;
    const tabs = sheet.querySelector<HTMLElement>(".tabs")!;
    const update = () => {
      const mobile =
        getComputedStyle(sheet).getPropertyValue("--mobile").trim() === "1";
      const height = mobile ? sheet.clientHeight : 0;
      const inset = parseFloat(getComputedStyle(sheet).paddingBottom);
      const base = head.offsetTop + head.offsetHeight + inset;
      set({
        full: height,
        mini: height ? base : 0,
        normal: height
          ? Math.min(
              height,
              Math.max(base + tabs.offsetHeight, window.innerHeight * peek),
            )
          : 0,
      });
    };
    const observer = new ResizeObserver(update);
    observer.observe(sheet);
    observer.observe(head);
    observer.observe(tabs);
    update();
    return () => observer.disconnect();
  }, [peek]);
  function settle(index: Level, velocity = 0) {
    stop();
    const from = position.current;
    const target = stops[index];
    setY(target);
    if (
      !full ||
      Math.abs(target - from) < 1 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    // Sample a critically damped spring. Let the compositor interpolate transforms.
    const v = Math.max(-1800, Math.min(1800, velocity));
    const frames = Array.from({ length: 31 }, (_, i) => {
      const t = i / 60;
      const d = from - target;
      const value =
        i === 30 ? target : target + (d + (v + 18 * d) * t) * Math.exp(-18 * t);
      return {
        transform:
          "translate3d(0," + Math.max(0, Math.min(stops[0], value)) + "px,0)",
      };
    });
    animation.current = ref.current!.animate(frames, { duration: 500 });
  }
  const initialized = useRef(false);
  useLayoutEffect(() => {
    if (!initialized.current && full) {
      setY(stops[level]);
      initialized.current = true;
    } else if (position.current !== stops[level]) settle(level);
  }, [level, full, mini, normal]);
  function down(e: PointerEvent<HTMLElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    // Capture on the pressed button so that stationary taps still reach it.
    const target = (e.target as Element).closest("button") ?? e.currentTarget;
    target.setPointerCapture(e.pointerId);
    moved.current = false;
    stop();
    drag.current = {
      pointer: e.pointerId,
      x: e.clientX,
      axis: null,
      start: e.clientY,
      offset: position.current,
      last: e.clientY,
      time: e.timeStamp,
      speed: 0,
    };
  }
  function move(e: PointerEvent<HTMLElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const diff = e.clientY - d.start;
    if (!d.axis) {
      const horizontal = Math.abs(e.clientX - d.x);
      if (Math.max(horizontal, Math.abs(diff)) < 7) return;
      d.axis = horizontal > Math.abs(diff) ? "x" : "y";
      moved.current = true;
    }
    if (d.axis === "x" || !full) return;
    d.speed = ((e.clientY - d.last) * 1000) / Math.max(8, e.timeStamp - d.time);
    d.time = e.timeStamp;
    d.last = e.clientY;
    setY(Math.min(stops[0], Math.max(0, d.offset + diff)));
  }
  function up(
    e: PointerEvent<HTMLElement>,
    swipe?: () => void,
    tap?: () => void,
  ) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    if (d.axis !== "y" || !full) {
      settle(level);
      // Chromium can suppress the first native click immediately after a flick.
      if (!d.axis && !(e.target as Element).closest("button")) tap?.();
      if (!d.axis && e.pointerType === "touch") {
        const button = (e.target as Element).closest("button");
        if (button) {
          button.click();
          // The late native click can land on whatever this one just opened.
          const swallow = (event: MouseEvent) => {
            if (!event.detail) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            release();
          };
          const release = () => {
            window.removeEventListener("click", swallow, true);
            window.removeEventListener("pointerdown", release, true);
          };
          window.addEventListener("click", swallow, true);
          window.addEventListener("pointerdown", release, true);
        }
      }
      if (d.axis === "x" && Math.abs(e.clientX - d.x) >= 64) swipe?.();
      return;
    }
    const v = e.timeStamp - d.time < 90 ? d.speed : 0;
    const target = position.current + Math.min(240, Math.max(-240, v * 0.16));
    const next =
      v < -500 && level === 1 && d.start - e.clientY > 40
        ? 2
        : v > 500 && level > 0 && e.clientY - d.start > 40
          ? ((level - 1) as Level)
          : ([0, 1, 2] as const).reduce(
              (best, k) =>
                Math.abs(stops[k] - target) < Math.abs(stops[best] - target)
                  ? k
                  : best,
              level,
            );
    settle(next, v);
    if (next !== level) change(next);
  }
  const gestures = {
    onPointerDown: down,
    onPointerMove: move,

    onPointerCancel: () => {
      drag.current = null;
      settle(level);
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (moved.current && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
  const summary = (swipe: () => void, tap: () => void) => ({
    ...gestures,
    onPointerUp: (e: PointerEvent<HTMLElement>) => up(e, swipe, tap),
  });
  const handle = {
    ...gestures,
    onPointerUp: (e: PointerEvent<HTMLElement>) => up(e),
    onClick: (e: React.MouseEvent) => {
      if (!moved.current || !e.detail)
        change(level === 2 ? 1 : level === 1 ? 2 : 1);
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        change(
          Math.min(
            2,
            Math.max(0, level + (e.key === "ArrowUp" ? 1 : -1)),
          ) as Level,
        );
      }
    },
  };
  return {
    ref,
    handle,
    summary,
    mobile: !!full,
    cover: level === 0 ? mini : normal,
    // Part of the sheet below the edge of the screen.
    hidden: level === 1 ? stops[1] : 0,
  };
}
