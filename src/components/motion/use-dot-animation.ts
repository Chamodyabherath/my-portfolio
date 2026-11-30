"use client";

import { useEffect, type RefObject } from "react";
import {
  createDotGrid,
  updateDots,
  type Dot,
  type DotPointer,
} from "@/lib/dot-physics";
import { createDotRenderer } from "@/lib/dot-renderer";

interface AnimationOptions {
  gap: number;
  size: number;
  dotColor: string;
  glowColor: string;
  opacity: number;
  radius: number;
  strength: number;
  spring: number;
  breathingSpeed: number;
  maxPixelRatio: number;
  maxCanvasPixels: number;
  maxDots: number;
  mobileMaxDots: number;
  mouseEnabled: boolean;
  touchEnabled: boolean;
  glowEnabled: boolean;
}

export function useDotAnimation(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  {
    gap,
    size,
    dotColor,
    glowColor,
    opacity,
    radius,
    strength,
    spring,
    breathingSpeed,
    maxPixelRatio,
    maxCanvasPixels,
    maxDots,
    mobileMaxDots,
    mouseEnabled,
    touchEnabled,
    glowEnabled,
  }: AnimationOptions,
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (!canvas || !host || !context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarsePointer = window.matchMedia(
      "(pointer: coarse) and (hover: none)",
    );
    const pointer: DotPointer = { x: 0, y: 0, intensity: 0 };
    let paint: ReturnType<typeof createDotRenderer> | undefined;

    let dots: Dot[] = [];
    let width = 0;
    let height = 0;
    let scale = 0;
    let frame = 0;
    let previousTime: number | undefined;
    let animationTime = 0;
    let inView = true;
    let touchId: number | undefined;
    let clientX: number | undefined;
    let clientY = 0;
    let pointerInBounds = false;
    let lastMovement = -Infinity;

    function animate(time: number) {
      const elapsed =
        previousTime === undefined ? 1000 / 60 : time - previousTime;
      if (
        !coarsePointer.matches ||
        previousTime === undefined ||
        elapsed >= 29
      ) {
        previousTime = time;
        const dt = Math.max(0, Math.min(elapsed / 1000, 0.1));
        animationTime += dt;
        const release = pointerInBounds
          ? Math.min(1, Math.max(0, (time - lastMovement - 105) / 185))
          : 1;
        pointer.intensity = 1 - release * release * (3 - 2 * release);
        updateDots(
          dots,
          pointer,
          dt,
          animationTime,
          radius,
          strength,
          spring,
          breathingSpeed,
          glowEnabled,
        );
        paint?.(dots, false);
      }
      frame = window.requestAnimationFrame(animate);
    }

    function sync() {
      const animateNow =
        inView &&
        !document.hidden &&
        paint !== undefined &&
        width > 0 &&
        height > 0 &&
        opacity > 0 &&
        !reducedMotion.matches &&
        (mouseEnabled || touchEnabled || breathingSpeed > 0 || glowEnabled);
      if (animateNow) {
        if (!frame) frame = window.requestAnimationFrame(animate);
        return;
      }
      window.cancelAnimationFrame(frame);
      frame = 0;
      previousTime = undefined;
      pointerInBounds = false;
      if (inView && !document.hidden) paint?.(dots, true);
    }

    const resize = (force = false) => {
      const bounds = canvas.getBoundingClientRect();
      const nextScale = Math.min(
        window.devicePixelRatio || 1,
        maxPixelRatio,
        coarsePointer.matches ? 1.5 : maxPixelRatio,
        Math.sqrt(maxCanvasPixels / (bounds.width * bounds.height)),
      );
      if (
        !force &&
        width === bounds.width &&
        height === bounds.height &&
        scale === nextScale
      )
        return;
      width = bounds.width;
      height = bounds.height;
      scale = nextScale;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      if (!canvas.width || !canvas.height) {
        paint = undefined;
        delete host.dataset.ready;
        sync();
        return;
      }
      paint = createDotRenderer(
        context,
        scale,
        size,
        dotColor,
        glowColor,
        glowEnabled,
        opacity,
      );
      const limit = coarsePointer.matches
        ? Math.min(maxDots, mobileMaxDots)
        : maxDots;
      dots = createDotGrid(width, height, gap, limit);
      animationTime = 0;
      pointerInBounds = false;
      paint(dots, true);
      host.dataset.ready = "";
      sync();
    };
    const measure = () => resize();
    const changeInput = () => resize(true);

    const trackPosition = () => {
      if (clientX === undefined || reducedMotion.matches) return;
      const bounds = canvas.getBoundingClientRect();
      pointer.x = clientX - bounds.left;
      pointer.y = clientY - bounds.top;
      pointerInBounds =
        pointer.x >= 0 &&
        pointer.x < bounds.width &&
        pointer.y >= 0 &&
        pointer.y < bounds.height;
    };
    const track = (event: PointerEvent) => {
      const allowed =
        event.pointerType === "touch"
          ? event.pointerId === touchId
          : mouseEnabled;
      if (!allowed) return;
      if (clientX !== event.clientX || clientY !== event.clientY) {
        lastMovement = performance.now();
      }
      clientX = event.clientX;
      clientY = event.clientY;
      trackPosition();
    };
    const startTouch = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || !event.isPrimary) return;
      touchId = event.pointerId;
      track(event);
    };
    const clearPointer = () => {
      pointerInBounds = false;
      clientX = undefined;
      touchId = undefined;
    };
    const endTouch = (event: PointerEvent) => {
      if (event.pointerId === touchId) clearPointer();
    };
    const leave = (event: PointerEvent) => {
      if (!event.relatedTarget) clearPointer();
    };

    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    intersection.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    reducedMotion.addEventListener("change", sync);
    coarsePointer.addEventListener("change", changeInput);
    window.addEventListener("resize", measure);
    if (mouseEnabled || touchEnabled) {
      window.addEventListener("pointermove", track, { passive: true });
      window.addEventListener("pointerout", leave, { passive: true });
      window.addEventListener("blur", clearPointer);
      window.addEventListener("scroll", trackPosition, {
        capture: true,
        passive: true,
      });
    }
    if (touchEnabled) {
      window.addEventListener("pointerdown", startTouch, { passive: true });
      window.addEventListener("pointerup", endTouch, { passive: true });
      window.addEventListener("pointercancel", endTouch, { passive: true });
    }
    resize();

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reducedMotion.removeEventListener("change", sync);
      coarsePointer.removeEventListener("change", changeInput);
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerout", leave);
      window.removeEventListener("blur", clearPointer);
      window.removeEventListener("scroll", trackPosition, true);
      window.removeEventListener("pointerdown", startTouch);
      window.removeEventListener("pointerup", endTouch);
      window.removeEventListener("pointercancel", endTouch);
      delete host.dataset.ready;
    };
  }, [
    canvasRef,
    gap,
    size,
    dotColor,
    glowColor,
    opacity,
    radius,
    strength,
    spring,
    breathingSpeed,
    maxPixelRatio,
    maxCanvasPixels,
    maxDots,
    mobileMaxDots,
    mouseEnabled,
    touchEnabled,
    glowEnabled,
  ]);
}
