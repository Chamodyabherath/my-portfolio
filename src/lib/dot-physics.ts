export interface Dot {
  originX: number;
  originY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseOpacity: number;
  brightness: number;
  phase: number;
  glow: number;
  pulseAt: number;
  pulseDuration: number;
}

export interface DotPointer {
  x: number;
  y: number;
  intensity: number;
}

export function createDotGrid(
  width: number,
  height: number,
  gap: number,
  limit: number,
) {
  const spacing = Math.max(
    gap,
    Math.ceil(Math.sqrt((width * height) / limit)),
    Math.ceil(Math.max(width, height) / limit),
  );
  const columns = Math.max(1, Math.floor(width / spacing));
  const rows = Math.max(1, Math.floor(height / spacing));
  const left = (width - (columns - 1) * spacing) / 2;
  const top = (height - (rows - 1) * spacing) / 2;
  const dots: Dot[] = [];

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = left + column * spacing;
      const y = top + row * spacing;
      const baseOpacity = 0.22 + Math.random() * 0.51;
      dots.push({
        originX: x,
        originY: y,
        x,
        y,
        vx: 0,
        vy: 0,
        baseOpacity,
        brightness: baseOpacity,
        phase: Math.random() * Math.PI * 2,
        glow: 0,
        pulseAt: Math.random() * 12,
        pulseDuration: 0.9 + Math.random() * 1.1,
      });
    }
  }
  return dots;
}

export function updateDots(
  dots: Dot[],
  pointer: DotPointer,
  dt: number,
  time: number,
  radius: number,
  strength: number,
  spring: number,
  breathingSpeed: number,
  glowEnabled: boolean,
) {
  const radiusSquared = radius * radius;
  const displacementLimit = Math.min(70, strength * radius * 0.29);
  const decay = Math.exp(-spring * dt);
  const breathPhase = time * breathingSpeed * 1.7;

  for (const dot of dots) {
    let pressure = 0;
    let targetX = dot.originX;
    let targetY = dot.originY;
    if (pointer.intensity > 0) {
      const dx = dot.originX - pointer.x;
      const dy = dot.originY - pointer.y;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared > 0 && distanceSquared < radiusSquared) {
        const distance = Math.sqrt(distanceSquared);
        const edge = 1 - distance / radius;
        const center = Math.min(1, distance / 8);
        pressure =
          pointer.intensity *
          edge *
          edge *
          (3 - 2 * edge) *
          center *
          center *
          (3 - 2 * center);
        const displacement = (pressure * displacementLimit) / distance;
        targetX += dx * displacement;
        targetY += dy * displacement;
      }
    }

    if (
      pressure ||
      dot.x !== dot.originX ||
      dot.y !== dot.originY ||
      dot.vx ||
      dot.vy
    ) {
      // Exact solution to a critically damped spring for this frame's target.
      const x = dot.x - targetX;
      const y = dot.y - targetY;
      const velocityX = dot.vx + spring * x;
      const velocityY = dot.vy + spring * y;
      dot.x = targetX + (x + velocityX * dt) * decay;
      dot.y = targetY + (y + velocityY * dt) * decay;
      dot.vx = (dot.vx - spring * velocityX * dt) * decay;
      dot.vy = (dot.vy - spring * velocityY * dt) * decay;
      if (
        !pressure &&
        Math.abs(dot.x - dot.originX) + Math.abs(dot.y - dot.originY) < 0.015 &&
        Math.abs(dot.vx) + Math.abs(dot.vy) < 0.12
      ) {
        dot.x = dot.originX;
        dot.y = dot.originY;
        dot.vx = 0;
        dot.vy = 0;
      }
    }

    let pulse = 0;
    if (glowEnabled && time >= dot.pulseAt) {
      const progress = (time - dot.pulseAt) / dot.pulseDuration;
      if (progress < 1) {
        const envelope =
          progress < 0.32 ? progress / 0.32 : (1 - progress) / 0.68;
        pulse = envelope * envelope * (3 - 2 * envelope);
      } else {
        dot.pulseAt = time + 8 + Math.random() * 18;
      }
    }

    const breath = breathingSpeed
      ? Math.sin(breathPhase + dot.phase) * 0.14
      : 0;
    const motionGlow =
      glowEnabled && (dot.vx || dot.vy)
        ? Math.min(0.075, (Math.abs(dot.vx) + Math.abs(dot.vy)) * 0.0007)
        : 0;
    dot.brightness = Math.min(
      1,
      Math.max(0.06, dot.baseOpacity + breath + pressure * 0.22 + pulse * 0.18),
    );
    dot.glow = pulse * 0.18 + motionGlow;
  }
}
