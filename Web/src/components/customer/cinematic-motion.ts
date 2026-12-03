"use client";

import { useEffect, type RefObject } from "react";
import { cinematicScenes } from "./cinematic-scenes";

const motionQuery = "(prefers-reduced-motion: no-preference) and (min-height: 600px)";

type NetworkPreference = { saveData?: boolean; effectiveType?: string };

function shouldUseSequence() {
  const device = navigator as Navigator & { deviceMemory?: number; connection?: NetworkPreference };
  return !device.connection?.saveData
    && !["slow-2g", "2g"].includes(device.connection?.effectiveType ?? "")
    && !(device.deviceMemory && device.deviceMemory <= 2)
    && !(device.hardwareConcurrency && device.hardwareConcurrency <= 2);
}

async function decodeFrame(src: string) {
  const image = new window.Image();
  image.fetchPriority = "low";
  image.src = src;
  await image.decode();
  return src;
}

export function useCinematicMotion(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const hero = ref.current;
    const stage = hero?.querySelector<HTMLElement>("[data-cinematic-stage]");
    const poster = hero?.querySelector<HTMLImageElement>("[data-cinematic-poster]");
    if (!hero || !stage || !poster) return;

    const frames = [...hero.querySelectorAll<HTMLElement>("[data-cinematic-frame]")];
    const captions = [...hero.querySelectorAll<HTMLElement>("[data-cinematic-caption]")];
    const progress = hero.querySelector<HTMLElement>("[data-cinematic-progress]");
    if (!progress || frames.length !== cinematicScenes.length || captions.length !== frames.length) return;

    const motion = window.matchMedia(motionQuery);
    const mobile = window.matchMedia("(max-width: 767px)");
    let generation = 0;
    let animationFrame = 0;
    let revert: (() => void) | undefined;

    const reset = () => {
      generation++;
      revert?.();
      revert = undefined;
      hero.dataset.cinematicMode = "poster";
      hero.dataset.cinematicScene = "1";
      for (const frame of frames) frame.style.removeProperty("background-image");
    };

    const start = () => {
      reset();
      // Leave restored or deep-linked scroll positions in their original document flow.
      if (!motion.matches || !shouldUseSequence() || window.scrollY > 8 || window.location.hash) return;

      const current = generation;
      const variant = mobile.matches ? "mobile" : "desktop";
      hero.dataset.cinematicMode = "loading";

      const enhance = async () => {
        await poster.decode();
        if (current !== generation) return;
        if (new URL(poster.currentSrc).pathname !== cinematicScenes[0][variant]) {
          reset();
          return;
        }

        const [sources, { gsap }, { ScrollTrigger }] = await Promise.all([
          Promise.all(cinematicScenes.slice(1).map((scene) => decodeFrame(scene[variant]))),
          import("gsap"),
          import("gsap/ScrollTrigger"),
        ]);

        if (current !== generation) return;
        if (window.scrollY > 8 || window.location.hash) {
          reset();
          return;
        }

        sources.forEach((src, index) => {
          frames[index + 1].style.backgroundImage = `url("${src}")`;
        });
        hero.dataset.cinematicMode = "sequence";
        gsap.registerPlugin(ScrollTrigger);

        const context = gsap.context(() => {
          const timeline = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: () => `+=${hero.offsetHeight - stage.offsetHeight}`,
              scrub: true,
            },
          });
          timeline.to(progress, { scaleX: 1, duration: frames.length }, 0);

          for (let index = 1; index < frames.length; index++) {
            timeline
              .to(frames[index], { autoAlpha: 1, duration: 0.38 }, index - 0.21)
              .set(frames[index - 1], { visibility: "hidden" }, index + 0.17)
              .to(captions[index - 1], { autoAlpha: 0, y: -6, duration: 0.16 }, index - 0.18)
              .fromTo(captions[index], { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.2 }, index - 0.01);
          }

          timeline.eventCallback("onUpdate", () => {
            const scene = String(Math.min(frames.length, Math.floor(timeline.time()) + 1));
            if (hero.dataset.cinematicScene !== scene) hero.dataset.cinematicScene = scene;
          });
          timeline.scrollTrigger?.refresh();
        }, hero);

        revert = () => context.revert();
      };

      void enhance().catch(() => {
        if (generation === current) reset();
      });
    };

    const schedule = () => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(start);
    };
    schedule();
    motion.addEventListener("change", schedule);
    mobile.addEventListener("change", schedule);
    return () => {
      window.cancelAnimationFrame(animationFrame);
      motion.removeEventListener("change", schedule);
      mobile.removeEventListener("change", schedule);
      reset();
    };
  }, [ref]);
}
