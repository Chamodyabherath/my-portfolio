import type { Dot } from "./dot-physics";

interface Stamp {
  dx: number;
  dy: number;
  alpha: number;
}

const phaseCount = 4;
const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
const redShift = littleEndian ? 0 : 24;
const greenShift = littleEndian ? 8 : 16;
const blueShift = littleEndian ? 16 : 8;
const alphaShift = littleEndian ? 24 : 0;
const rgbMask = littleEndian ? 0x00ffffff : 0xffffff00;

export function createDotRenderer(
  context: CanvasRenderingContext2D,
  scale: number,
  radius: number,
  color: string,
  glowColor: string,
  glowEnabled: boolean,
  opacity: number,
) {
  const { width, height } = context.canvas;
  const image = context.createImageData(width, height);
  const pixels = new Uint32Array(image.data.buffer);
  const core = createStamps(radius * scale, false);
  const halo = glowEnabled
    ? createStamps(Math.min(24, Math.max(3, radius * 4)) * scale, true)
    : null;
  const coreInk = readInk(color);
  const haloInk = halo ? readInk(glowColor) : coreInk;

  function stamp(
    samples: Stamp[],
    x: number,
    y: number,
    ink: typeof coreInk,
    brightness: number,
  ) {
    const strength = brightness * opacity * ink.alpha;
    for (const sample of samples) {
      const px = x + sample.dx;
      const py = y + sample.dy;
      if (px < 0 || px >= width || py < 0 || py >= height) continue;
      const alpha = Math.round(strength * sample.alpha);
      if (!alpha) continue;
      const index = py * width + px;
      const destination = pixels[index];
      const existingAlpha = (destination >>> alphaShift) & 255;
      const behind = (existingAlpha * (255 - alpha)) / 255;
      const blendedAlpha = behind + alpha;
      let rgb = ink.rgb;

      if (existingAlpha && (destination & rgbMask) >>> 0 !== ink.rgb) {
        // Different ink colors can overlap when nearby dots distort.
        const blend = (channel: number, shift: number) =>
          Math.round(
            (channel * alpha + ((destination >>> shift) & 255) * behind) /
              blendedAlpha,
          );
        rgb =
          (blend(ink.r, redShift) << redShift) |
          (blend(ink.g, greenShift) << greenShift) |
          (blend(ink.b, blueShift) << blueShift);
      }

      pixels[index] = rgb | (Math.round(blendedAlpha) << alphaShift);
    }
  }

  return (dots: Dot[], staticFrame: boolean) => {
    pixels.fill(0);
    for (const dot of dots) {
      const x = Math.round(
        (staticFrame ? dot.originX : dot.x) * scale * phaseCount,
      );
      const y = Math.round(
        (staticFrame ? dot.originY : dot.y) * scale * phaseCount,
      );
      const phase = (x & 3) + (y & 3) * phaseCount;
      const px = Math.floor(x / phaseCount);
      const py = Math.floor(y / phaseCount);
      if (!staticFrame && halo && dot.glow > 0.025) {
        stamp(halo[phase], px, py, haloInk, dot.glow);
      }
      stamp(
        core[phase],
        px,
        py,
        coreInk,
        staticFrame ? dot.baseOpacity : dot.brightness,
      );
    }
    context.putImageData(image, 0, 0);
  };
}

function createStamps(radius: number, halo: boolean) {
  const extent = Math.ceil(radius + 1);
  const stamps: Stamp[][] = [];
  for (let phaseY = 0; phaseY < phaseCount; phaseY++) {
    for (let phaseX = 0; phaseX < phaseCount; phaseX++) {
      const samples: Stamp[] = [];
      for (let y = -extent; y < extent; y++) {
        for (let x = -extent; x < extent; x++) {
          let coverage = 0;
          for (let sy = 0; sy < phaseCount; sy++) {
            for (let sx = 0; sx < phaseCount; sx++) {
              const dx = x + (sx + 0.5 - phaseX) / phaseCount;
              const dy = y + (sy + 0.5 - phaseY) / phaseCount;
              const distance = (dx * dx + dy * dy) / (radius * radius);
              if (distance < 1)
                coverage += halo ? (1 - Math.sqrt(distance)) ** 2 : 1;
            }
          }
          if (coverage)
            samples.push({
              dx: x,
              dy: y,
              alpha: (coverage * 255) / phaseCount ** 2,
            });
        }
      }
      stamps.push(samples);
    }
  }
  return stamps;
}

function readInk(color: string) {
  const sample = document.createElement("canvas");
  sample.width = sample.height = 1;
  const context = sample.getContext("2d");
  context?.clearRect(0, 0, 1, 1);
  if (context) {
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
  }
  const [r, g, b, alpha] = context?.getImageData(0, 0, 1, 1).data ?? [
    3, 105, 161, 255,
  ];
  return {
    r,
    g,
    b,
    alpha: alpha / 255,
    rgb: ((r << redShift) | (g << greenShift) | (b << blueShift)) >>> 0,
  };
}
