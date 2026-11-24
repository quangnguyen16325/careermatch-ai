import {
  useEffect,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import type { ProductPhase } from "./productSteps";

/** Native scrolling stays in control. No timers, scroll interception or WebGL. */
export function useProductMotion(
  root: RefObject<HTMLDivElement | null>,
  setPhase: Dispatch<SetStateAction<ProductPhase>>,
) {
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 900px)");
    let frame = 0;
    let previousProgress = -1;
    let observer: IntersectionObserver | undefined;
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
    const stop = () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", scroll);
      observer?.disconnect();
      observer = undefined;
      window.cancelAnimationFrame(frame);
      frame = 0;
      element.style.removeProperty("--hero-scroll");
      previousProgress = -1;
    };
    const start = () => {
      stop();
      if (reduced.matches || !desktop.matches) return;
      window.addEventListener("scroll", scroll, { passive: true });
      window.addEventListener("resize", scroll, { passive: true });
      update();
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
    return () => {
      stop();
      reduced.removeEventListener("change", start);
      desktop.removeEventListener("change", start);
    };
  }, [root, setPhase]);
}
