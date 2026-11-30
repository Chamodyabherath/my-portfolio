"use client";

import { useRef, type CSSProperties } from "react";
import { useDotAnimation } from "./use-dot-animation";
import styles from "./dot-distortion-shader.module.css";

export interface DotDistortionShaderProps {
  className?: string;
  dotGap?: number;
  dotSize?: number;
  dotColor?: string;
  glowColor?: string;
  mouseRadius?: number;
  distortionStrength?: number;
  returnSpeed?: number;
  breathingSpeed?: number;
  opacity?: number;
  enableMouseInteraction?: boolean;
  enableTouchInteraction?: boolean;
  enableBreathing?: boolean;
  enableGlow?: boolean;
  darkBackground?: string;
  lightBackground?: string;
  maxPixelRatio?: number;
  maxCanvasPixels?: number;
  maxDots?: number;
  mobileMaxDots?: number;
}

export function DotDistortionShader({
  className = "absolute",
  dotGap = 14,
  dotSize = 1,
  dotColor = "#0369A1",
  glowColor = "#0369A1",
  mouseRadius = 100,
  distortionStrength = 1.2,
  returnSpeed = 0.06,
  breathingSpeed = 1,
  opacity = 1,
  enableMouseInteraction = true,
  enableTouchInteraction = false,
  enableBreathing = true,
  enableGlow = true,
  darkBackground = "#000000",
  lightBackground = "#FFFFFF",
  maxPixelRatio = 2,
  maxCanvasPixels = 12_000_000,
  maxDots = 14000,
  mobileMaxDots = 4500,
}: DotDistortionShaderProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const gap = clamp(dotGap, 4, 100, 14);
  const size = clamp(dotSize, 0.2, Math.min(gap / 2, 8), 1);
  const alpha = clamp(opacity, 0, 1, 1);

  useDotAnimation(canvas, {
    gap,
    size,
    dotColor,
    glowColor,
    opacity: alpha,
    radius: clamp(mouseRadius, 1, 500, 100),
    strength: clamp(distortionStrength, 0, 2.5, 1.2),
    spring: Math.sqrt(clamp(returnSpeed, 0.005, 0.3, 0.06)) * 39,
    breathingSpeed: enableBreathing ? clamp(breathingSpeed, 0, 4, 1) : 0,
    maxPixelRatio: clamp(maxPixelRatio, 1, 3, 2),
    maxCanvasPixels: clamp(maxCanvasPixels, 1_000_000, 24_000_000, 12_000_000),
    maxDots: Math.floor(clamp(maxDots, 1, 30000, 14000)),
    mobileMaxDots: Math.floor(clamp(mobileMaxDots, 1, 14000, 4500)),
    mouseEnabled: enableMouseInteraction,
    touchEnabled: enableTouchInteraction,
    glowEnabled: enableGlow,
  });

  const palette = {
    "--dot-dark": darkBackground,
    "--dot-light": lightBackground,
    "--dot-color": dotColor,
    "--dot-gap": `${gap}px`,
    "--dot-size": `${size}px`,
    "--dot-opacity": alpha * 0.45,
  } as CSSProperties;

  return (
    <div
      aria-hidden="true"
      className={`${styles.background} pointer-events-none inset-0 overflow-hidden ${className}`}
      style={palette}
    >
      <canvas ref={canvas} className="block size-full" />
    </div>
  );
}

function clamp(value: number, min: number, max: number, fallback: number) {
  return Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}
