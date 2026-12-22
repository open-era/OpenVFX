import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { spillPuddle, spillSheen } from '../../shapes/spill.ts';

type Params = 'size' | 'spread' | 'hold' | 'lobes' | 'fingers' | 'pour' | 'sheen' | 'droplets';

// Holds the largest spread (1.8 s) + largest hold (1.05 s) + a clean 0.4 s dry-out with a 12-fps safety margin.
const DURATION = 3.35;

/** Shared builder for the normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const spread = fx.p.spread;
  const hold = fx.p.hold;
  // Clean recede/fade window finishing strictly before DURATION so stepped pixel themes (12 fps) end empty.
  const fadeStart = spread + hold;
  const fadeDur = Math.max(0.38, Math.min(0.75, DURATION - 0.1 - fadeStart));
  const totalDur = fadeStart + fadeDur;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const seed = fx.rand.next();
  const lobes = Math.round(fx.p.lobes);
  const fingers = fx.p.fingers;

  // Pour arches from the origin (0, 0) along +x to pourX; puddle quad sits forward so its birth point (-0.30 uv)
  // lands directly under pourX while its forward fingers spread boldly along +x.
  const pourX = 0.58 * S;
  const poolX = 1.02 * S;
  const quadR = 1.48 * S;

  const uSpread = spread / totalDur;
  const uFade = fadeStart / totalDur;
  const progress = (u: number): number => (u <= 0 ? 0 : u >= uSpread ? 1 : u / uSpread);
  const dry = (u: number): number => {
    if (u <= uFade) return 0;
    const t = clamp01((u - uFade) / Math.max(1e-4, 1 - uFade));
    // Flat themes recede smoothly to 0 coverage at solid alpha 1 (zero ghosts or checker dither).
    // Soft themes retract thin fingers while alpha fades cleanly into the floor.
    return flat ? ease.inOut(t) : 0.46 * ease.in(t);
  };
  const puddleAlpha = flat
    ? 1
    : (u: number): number => {
      if (u < 0.04) return ease.out(u / 0.04);
      if (u <= uFade) return 1;
      const t = clamp01((u - uFade) / Math.max(1e-4, 1 - uFade));
      return 1 - ease.inOut(t);
    };

  const shapeBase = {
    progress,
    dry,
    lobes,
    fingers,
    seed,
  };

  // ---- 1. Puddle body on the floor: uneven lobed liquid pool pushing out creeping fingers that slow and stop.
  fx.shape(spillPuddle, {
    name: 'puddle',
    space: 'ground',
    at: 0.04,
    dur: Math.max(0.2, totalDur - 0.04),
    pos: [poolX, 0],
    size: quadR,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: puddleAlpha,
    glow: flat ? 0 : 0.72,
    p: shapeBase,
  });

  // ---- 2. Surface ripples strictly inside the puddle where the pouring stream impacts the floor.
  const pourDur = Math.min(spread * 0.65, 1.05);
  if (!calm && fx.p.pour > 0.05) {
    const rippleCount = 3;
    for (let i = 0; i < rippleCount; i += 1) {
      const startAt = 0.1 + i * (pourDur * 0.27);
      const ripDur = Math.min(0.42, spread * 0.32);
      // Sized and positioned inside the expanding pool core so ripples never escape outside the liquid edge.
      const ripSize = (0.17 + 0.055 * i) * S;
      const ripX = pourX + (0.06 + 0.04 * i) * S;
      if (flat) {
        fx.shape(solidRing, {
          name: 'ripples',
          space: 'ground',
          at: startAt,
          dur: ripDur,
          pos: [ripX, 0],
          size: ripSize,
          color: 'accent',
          color2: 'core',
          glow: 0,
          p: {
            radius: ramp(0.15, 0.85, ease.outCubic),
            width: keys([0, 0.18], [0.55, 0.1], [0.9, 0], [1, 0]),
          },
        });
      } else {
        fx.shape(ring, {
          name: 'ripples',
          space: 'ground',
          at: startAt,
          dur: ripDur,
          pos: [ripX, 0],
          size: ripSize,
          color: 'accent',
          color2: 'core',
          alpha: keys([0, 0], [0.15, 0.85], [0.75, 0.28], [1, 0]),
          glow: 0.85,
          p: {
            radius: ramp(0.15, 0.88, ease.outCubic),
            width: ramp(0.14, 0.035, ease.out),
            bloom: 0.75,
          },
        });
      }
    }
  }

  // ---- 3. Gliding specular highlight sweeping across the wet surface as the spill settles and holds.
  if (fx.p.sheen > 0) {
    const sheenAmt = fx.p.sheen;
    const uSheenStart = Math.min(uFade * 0.65, uSpread * 0.5);
    const uSheenEnd = Math.min(0.94, uFade + (1 - uFade) * 0.3);
    const sheenU = (u: number): number => clamp01((u - uSheenStart) / Math.max(0.08, uSheenEnd - uSheenStart));
    const glide = (u: number): number => {
      const t = sheenU(u);
      return -0.92 + 1.84 * ease.inOut(t);
    };
    const band = (u: number): number => {
      if (u <= uSheenStart || u >= uSheenEnd) return 0;
      const t = sheenU(u);
      // Enters and leaves by tapering width cleanly to 0 so flat themes stay crisp with zero ghosts/dither.
      const env = keys([0, 0], [0.15, 1], [0.82, 0.94], [1, 0])(t);
      return sheenAmt * (calm ? 0.8 : 1) * env;
    };
    fx.shape(spillSheen, {
      name: 'sheen',
      space: 'ground',
      at: 0.04,
      dur: Math.max(0.2, totalDur - 0.04),
      pos: [poolX, 0],
      size: quadR,
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      alpha: flat ? 1 : (u: number): number => 1 * clamp01(1 - dry(u) * 1.8),
      glow: flat ? 0 : 1,
      p: {
        ...shapeBase,
        glide,
        band,
      },
    });
  }

  // ---- 4. Pouring stream arching from the tipped mouth at (0, 0) along +x onto the floor puddle.
  if (fx.p.pour > 0) {
    const streamDur = pourDur + 0.16;
    const baseW = (0.18 + 0.05 * S) * fx.p.pour;
    const archY = 0.26 * Math.sqrt(S);
    fx.ribbon({
      name: 'stream',
      dur: streamDur,
      segments: 20,
      path: (s, u) => {
        const wobble = calm ? 0 : Math.sin(s * 8.0 - u * 16 + seed * 6.28) * 0.022 * S * s * (1 - s);
        const x = s * pourX;
        // Graceful gravity-like pour arc leaving the tipped mouth along +x and landing on the floor at (pourX, 0).
        const y = archY * (1 - s * s) * 0.55 + archY * 0.45 * Math.sin(s * Math.PI) + wobble;
        return [x, y];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.14)),
      tail: (u) => (u < 0.72 ? 0 : ease.in(clamp01((u - 0.72) / 0.26))),
      width: (u) => {
        const pulseW = calm ? 1 : 0.92 + 0.08 * Math.sin(u * 15);
        const env = keys([0, 0.4], [0.1, 1], [0.7, 0.9], [0.95, 0], [1, 0])(u);
        return baseW * pulseW * env;
      },
      taper: (s) => 0.62 + 0.48 * Math.sin(s * Math.PI * 0.85 + 0.18),
      color: ['secondary', 'primary', 'core', 'accent'],
      alpha: 1,
      glow: flat ? 0 : 0.75,
    });
  }

  // ---- 5. Gravity-driven pouring beads & impact splash droplets (real gravity + wind + floor bounce).
  if (fx.p.droplets > 0) {
    const dCount = fx.p.droplets * k * (calm ? 0.35 : 1);
    const vScale = Math.sqrt(S);
    // Pouring beads streaming along +x from the tipped mouth and arcing downward under gravity.
    fx.sprites({
      name: 'droplets',
      sprite: 'mote',
      at: 0.02,
      count: dCount * 0.55,
      emit: Math.max(0.18, pourDur * 0.86),
      life: [0.28, 0.46],
      from: { shape: 'point', at: [0, 0.15 * vScale] },
      dir: 0.25,
      spread: calm ? 0.14 : 0.3,
      speed: [1.55 * vScale, 2.55 * vScale],
      gravity: 6.8 * vScale,
      drag: 0.35,
      size: [0.062, 0.108],
      sizeOver: keys([0, 0.45], [0.16, 1], [0.78, 0.82], [1, 0]),
      alphaOver: pix ? 1 : fade(0.05, 0.2),
      color: ['accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.75,
    });

    // Impact splash droplets hopping off the pour landing spot on the floor and arcing down under gravity.
    fx.sprites({
      name: 'droplets',
      sprite: 'spark',
      at: 0.07,
      count: dCount * 0.45,
      emit: Math.max(0.2, pourDur * 0.82),
      life: [0.26, 0.48],
      from: { shape: 'disc', r: 0.14 * S, at: [pourX, 0.05 * vScale] },
      dir: Math.PI * 0.42,
      spread: calm ? 0.65 : 1.45,
      speed: calm ? [0.8 * vScale, 1.3 * vScale] : [1.45 * vScale, 2.75 * vScale],
      gravity: 7.4 * vScale,
      drag: 0.45,
      size: [0.054, 0.09],
      aspect: [1.5, 2.6],
      rot: 'velocity',
      sizeOver: keys([0, 0.5], [0.15, 1], [0.76, 0.78], [1, 0]),
      alphaOver: pix ? 1 : fade(0.05, 0.22),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.88,
    });
  }

  // ---- 6. Wet surface light reflection.
  fx.light({
    name: 'light',
    at: 0.04,
    dur: Math.max(0.2, totalDur - 0.04),
    pos: [poolX, 0.25],
    color: 'primary',
    radius: 2.8 * S + 0.8,
    intensity: (u) => {
      const up = ease.out(clamp01(u / Math.max(0.15, uSpread * 0.5)));
      const down = u <= uFade ? 1 : 1 - ease.inOut(clamp01((u - uFade) / Math.max(1e-4, 1 - uFade)));
      return (calm ? 0.55 : 0.88) * up * down;
    },
  });

  // ---- Sound & camera feel.
  if (!calm) {
    fx.feel({ at: 0.05, shake: 0.08 });
  }
  fx.sound('whoosh', { at: 0.02, volume: 0.5, pitch: 0.82 });
  fx.sound('pop', { at: 0.12, volume: 0.45, pitch: 0.92 });
  fx.sound('sweep', { at: 0.22, volume: 0.4, pitch: 0.78 });
}

export default defineEffect({
  id: 'liquid.spill',
  title: 'Spill',
  category: 'liquid',
  kind: 'liquid',
  objects: [],
  use: 'A bottle or barrel tips over and liquid pours along +x, spreading across the floor into an uneven lobed puddle that settles and dries. Play it at the tipped mouth on the floor.',
  find: {
    en: ['spill', 'puddle', 'pour', 'liquid spill', 'oil slick', 'potion spill', 'ooze', 'leak', 'tipped barrel', 'floor pool'],
    zh: ['泼洒', '溢出', '液体扩散', '水洼', '油渍', '药水洒出', '倾倒'],
  },
  events: [],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  center: [1.1, 0],
  // At size 2.5 the puddle quad (poolX 2.55 + quadR 3.70 = 6.25) reaches 5.15 from center.x 1.1.
  extentMax: 5.3,
  elemental: true,
  params: {
    size: {
      default: 1.35, min: 0.6, max: 2.5,
      about: 'Final radius of the spilled puddle in units; 1.35 is a broad pool beside a tipped barrel.',
    },
    spread: {
      default: 1.5, min: 0.5, max: 1.8,
      about: 'Seconds the puddle takes to push its uneven fingers outward before slowing to a stop.',
    },
    hold: {
      default: 0.95, min: 0.15, max: 1.05,
      about: 'Seconds the settled puddle holds at full size before receding and fading away.',
    },
    lobes: {
      default: 6, min: 3, max: 8,
      about: 'Number of uneven liquid lobes pushing out around the puddle edge; rounded to a whole number.',
    },
    fingers: {
      default: 0.56, min: 0.12, max: 0.78,
      about: 'How far the creeping fingers extend past the pool: 0.12 is a smooth oval, 0.78 long tongues.',
    },
    pour: {
      default: 1, min: 0, max: 1.8,
      about: 'Thickness of the pouring stream from the origin along +x; 0 for none.',
    },
    sheen: {
      default: 1, min: 0, max: 1.8,
      about: 'Strength and width of the wet highlight gliding across the settling surface; 0 for none.',
    },
    droplets: {
      default: 20, min: 0, max: 44,
      about: 'Pouring and splashing liquid droplets arcing onto the floor; 0 for none.',
    },
  },
  variants: {
    water: {
      about: 'Clear spilled water: bright cyan pool spreading briskly with crisp ripples, a broad sheen and lively splashes.',
      colors: ['#47c8ff', '#1668b8', '#c8f4ff'],
      params: { spread: 1.1, fingers: 0.6, sheen: 1.5, droplets: 32 },
    },
    oil: {
      about: 'Thick dark oil slick: slow, heavy pooling with smooth rounded lobes, an iridescent sheen and no splash droplets.',
      colors: ['#4a5678', '#222a40', '#8ef0d4'],
      params: { spread: 1.8, hold: 1.05, fingers: 0.24, lobes: 4, droplets: 0 },
      parts: {
        ripples: { off: true },
        sheen: { colors: ['#9c78ff', '#42f2d8', '#eefbff'], brightness: 1.35 },
      },
    },
    potion: {
      about: 'Spilled alchemical potion: vivid magenta brew pushing out long glowing fingers with energetic splash beads.',
      colors: ['#e83dff', '#6d12a8', '#ff9ef6'],
      glow: 1.3,
      params: { size: 1.5, lobes: 7, fingers: 0.7, droplets: 34 },
    },
    slime: {
      about: 'Thick green ooze: slow, lumpy, many-lobed puddle that pours thickly and lingers long on the floor.',
      colors: ['#7dff32', '#268018', '#d8ff7a'],
      speed: 0.85,
      params: { lobes: 8, fingers: 0.74, spread: 1.75, hold: 1.05, pour: 1.45 },
    },
    darkSeep: {
      about: 'Dark liquid seeps across a stone floor and settles into an uneven pool with a faint silver sheen.',
      colors: ['#373840', '#19191f', '#6b7180'],
      glow: 0,
      speed: 0.78,
      params: { size: 1.65, spread: 1.8, hold: 1.05, lobes: 5, fingers: 0.43, pour: 0, sheen: 0.42, droplets: 0 },
      parts: { light: { off: true }, sheen: { brightness: 0.68 } },
    },
    dryingTide: {
      about: 'A shallow blue-green tide puddle settles and dries with a pale salt rim around its uneven edge.',
      colors: ['#579493', '#285965', '#fff5d9'],
      glow: 0,
      speed: 0.7,
      params: { size: 1.68, spread: 0.68, hold: 1.02, lobes: 6, fingers: 0.4, pour: 0, sheen: 0, droplets: 0 },
      parts: { light: { off: true } },
    },
    dryingDrop: {
      about: 'A single glossy blue droplet catches a white glint and shrinks as it dries.',
      colors: ['#4daed9', '#226496', '#85d9ec'],
      glow: 0,
      speed: 0.8,
      params: { size: 0.76, spread: 0.5, hold: 0.18, lobes: 3, fingers: 0.12, pour: 0, sheen: 0.94, droplets: 0 },
      parts: { light: { off: true }, sheen: { colors: ['#eaffff', '#b9f6ff', '#ffffff'], brightness: 1.12 } },
    },
    small: {
      about: 'A tipped small vial: compact spill that spreads quickly and dries soon after.',
      params: { size: 0.75, spread: 0.85, hold: 0.4, pour: 0.7, droplets: 10 },
    },
    coffee: {
      about: 'Spilled coffee from a tipped cup: a thin brown fan of long fingers spreads across the floor with a soft crema sheen and a few drops.',
      colors: ['#7a4420', '#2e1709', '#c9965a'],
      glow: 0.1,
      params: { size: 1.55, spread: 1.25, hold: 0.9, lobes: 8, fingers: 0.78, pour: 0.9, sheen: 0.7, droplets: 12 },
      parts: { sheen: { colors: ['#e8c79a', '#b07a45', '#f3e0c4'], brightness: 0.9 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
