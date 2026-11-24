import {
  useEffect,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import type { ProductPhase } from "./productSteps";

/** Native scrolling stays in control. No timers, continuous loops, scroll interception or WebGL. */
export function useProductMotion(
  root: RefObject<HTMLDivElement | null>,
  setPhase: Dispatch<SetStateAction<ProductPhase>>,
) {
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 900px)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let frame = 0;
    let previousProgress = -1;
    let observer: IntersectionObserver | undefined;
    const tiltCleanups: Array<() => void> = [];

    const update = () => {
      frame = 0;
      const hero = element.querySelector<HTMLElement>(".product-hero");
      if (!hero) return;
      const progress = Math.max(
        0,
        Math.min(
          1,
          -hero.getBoundingClientRect().top / Math.max(1, hero.offsetHeight),
        ),
      );
      if (progress !== previousProgress) {
        element.style.setProperty("--hero-scroll", String(progress));
        previousProgress = progress;
      }
    };
    const scroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    const clearTilt = () => {
      for (const cleanup of tiltCleanups) cleanup();
      tiltCleanups.length = 0;
      element
        .querySelectorAll<HTMLElement>("[data-tilt-stage]")
        .forEach((stage) => {
          stage.style.removeProperty("--tilt-x");
          stage.style.removeProperty("--tilt-y");
          stage.style.removeProperty("--glare-x");
          stage.style.removeProperty("--glare-y");
        });
    };

    const attachTilt = () => {
      if (!finePointer.matches) return;
      const stages = element.querySelectorAll<HTMLElement>("[data-tilt-stage]");
      stages.forEach((stage) => {
        let stageFrame = 0;
        let pendingX = 0;
        let pendingY = 0;
        let pendingGlareX = 50;
        let pendingGlareY = 30;
        let active = false;

        const commitTilt = () => {
          stageFrame = 0;
          if (!active) {
            stage.style.setProperty("--tilt-x", "0");
            stage.style.setProperty("--tilt-y", "0");
            stage.style.setProperty("--glare-x", "50%");
            stage.style.setProperty("--glare-y", "30%");
            return;
          }
          stage.style.setProperty("--tilt-x", pendingX.toFixed(3));
          stage.style.setProperty("--tilt-y", pendingY.toFixed(3));
          stage.style.setProperty("--glare-x", `${pendingGlareX.toFixed(1)}%`);
          stage.style.setProperty("--glare-y", `${pendingGlareY.toFixed(1)}%`);
        };

        const onPointerMove = (event: PointerEvent) => {
          const rect = stage.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          const nx = Math.max(
            -1,
            Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2),
          );
          const ny = Math.max(
            -1,
            Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2),
          );
          pendingX = -ny;
          pendingY = nx;
          pendingGlareX = ((event.clientX - rect.left) / rect.width) * 100;
          pendingGlareY = ((event.clientY - rect.top) / rect.height) * 100;
          active = true;
          if (!stageFrame)
            stageFrame = window.requestAnimationFrame(commitTilt);
        };

        const onPointerLeave = () => {
          active = false;
          if (!stageFrame)
            stageFrame = window.requestAnimationFrame(commitTilt);
        };

        stage.addEventListener("pointermove", onPointerMove, { passive: true });
        stage.addEventListener("pointerleave", onPointerLeave, {
          passive: true,
        });
        tiltCleanups.push(() => {
          window.cancelAnimationFrame(stageFrame);
          stageFrame = 0;
          stage.removeEventListener("pointermove", onPointerMove);
          stage.removeEventListener("pointerleave", onPointerLeave);
        });
      });
    };

    const stop = () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", scroll);
      observer?.disconnect();
      observer = undefined;
      window.cancelAnimationFrame(frame);
      frame = 0;
      clearTilt();
      element.style.removeProperty("--hero-scroll");
      previousProgress = -1;
    };
    const start = () => {
      stop();
      if (reduced.matches || !desktop.matches) return;
      window.addEventListener("scroll", scroll, { passive: true });
      window.addEventListener("resize", scroll, { passive: true });
      update();
      attachTilt();
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const phase = Number((entry.target as HTMLElement).dataset.chapter);
            if (phase === 0 || phase === 1 || phase === 2) setPhase(phase);
          }
        },
        { rootMargin: "-35% 0px -35% 0px", threshold: 0 },
      );
      element
        .querySelectorAll("[data-chapter]")
        .forEach((chapter) => observer?.observe(chapter));
    };
    start();
    reduced.addEventListener("change", start);
    desktop.addEventListener("change", start);
    finePointer.addEventListener("change", start);
    return () => {
      stop();
      reduced.removeEventListener("change", start);
      desktop.removeEventListener("change", start);
      finePointer.removeEventListener("change", start);
    };
  }, [root, setPhase]);
}
