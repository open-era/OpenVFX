import { defineEffect, ease, fall, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { flashRing, tearFlare } from '../../shapes/ribbon-break-flash.ts';

type Param =
  | 'span'
  | 'width'
  | 'flashSize'
  | 'flashGap'
  | 'ringSize'
  | 'sparks'
  | 'frays'
  | 'whip'
  | 'recoil'
  | 'whiteCore';

/** Total play length in seconds. */
const DURATION = 0.95;
/** Seconds until the ribbon tears at its middle: the first white flash. */
const BREAK = 0.1;
/** Length of each flash burst in seconds. */
const FLASH_DUR = 0.16;
/** Quad room around a ring's drawn radius so its soft bloom never clips. */
const RING_ROOM = 1.24;
/** Quad room around a flare: the blade reaches 0.68 of the quad half-size and the halo 0.15 more. */
const FLARE_ROOM = 1.38;
/** Share of the ribbon length its torn end snaps back from the break point. */
const TIP_BACK = 0.5;

/** Shared builder for the normal and reduced-motion (`calm`) versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const {
    span, width, flashSize, flashGap, ringSize, sparks, frays, whip, recoil, whiteCore,
  } = fx.p as Record<Param, number>;

  const uB = BREAK / DURATION;
  const t1 = BREAK;
  const t2 = BREAK + flashGap;

  // Seed choices: which way each torn half curls, the wave phase, the tilt of the two flares, the bow of the ribbon.
  const flickR = 0.6 + 0.5 * fx.rand.next();
  const flickL = -(0.6 + 0.5 * fx.rand.next());
  const phaseR = fx.rand.angle();
  const phaseL = fx.rand.angle();
  const slant = (fx.rand.next() - 0.5) * 0.18;
  const tilt2 = slant + 0.36 + (fx.rand.next() - 0.5) * 0.3;
  const sag = (0.15 + 0.09 * fx.rand.next()) * (span / 2.1);
  const waveK = 1.35 + 0.35 * fx.rand.next();

  // ---- 1. The ribbon: two halves meeting at the break point, then recoiling and curling apart.
  const shapeWidth = keys([0, 0], [0.05, 0.86], [0.12, 1], [0.62, 0.95], [0.86, 0.34], [0.93, 0], [1, 0]);
  const softAlpha = keys([0, 0.9], [0.06, 1], [0.7, 0.92], [0.9, 0.35], [0.95, 0]);
  const taper = (s: number) => 0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, 0.08 + s * 0.92));
  const sheenTaper = (s: number) => taper(s) * (0.5 + 0.5 * Math.sin(Math.PI * s));

  const makePath = (side: -1 | 1, flick: number, phase: number) =>
    (s: number, u: number): [number, number] => {
      const q = Math.max(0, (u - uB) / (1 - uB));
      const r = ease.outCubic(Math.min(1, q));
      const rq = ease.outQuint(Math.min(1, q));
      const tipShift = recoil * span * TIP_BACK * r;
      const baseX = tipShift + (span - tipShift) * s;
      // Before the break the ribbon sags gently at its middle, both halves meeting smoothly.
      const sagY = -sag * Math.cos(Math.PI * 0.5 * s) * (1 - 0.45 * r);
      // A faint tension tremor while it is whole, gone the moment it tears.
      const tremble = calm ? 0 : Math.sin(s * Math.PI) * Math.sin(u * 46 + phase) * 0.012 * (1 - r);
      // A wave travels from the torn tip down the snapping half.
      const env = (1 - s) * r * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, s * 0.85 + 0.12)));
      const wave = Math.sin(s * waveK * TAU + phase - q * TAU * 1.15) * whip * env;
      // The torn tip curls away, up on one side and down on the other.
      const curl = flick * whip * 1.5 * rq * Math.pow(1 - s, 3.2);
      return [side * baseX, sagY + wave + curl + tremble];
    };

  for (const side of [-1, 1] as const) {
    const path = makePath(side, side > 0 ? flickR : flickL, side > 0 ? phaseR : phaseL);
    // The main satin band: hot at the torn tip, then the main, deep and accent colours out to the end.
    fx.ribbon({
      name: 'ribbon', dur: DURATION, path, head: 1, tail: 0,
      width: (u) => width * shapeWidth(u),
      taper,
      color: ['core', 'primary', 'secondary', 'accent'],
      alpha: flat ? 1 : softAlpha,
      glow: soft ? 0.85 : 0.35,
      segments: 30,
    });
    // A brighter sheen running down the middle of the band.
    fx.ribbon({
      name: 'ribbon', dur: DURATION, path, head: 1, tail: 0,
      width: (u) => width * shapeWidth(u) * 0.42,
      taper: sheenTaper,
      color: ['core', 'core', 'accent', 'primary'],
      alpha: flat ? 1 : softAlpha,
      glow: soft ? 1 : 0.4,
      segments: 30,
    });
  }

  // ---- 2. Double white flash: two white-hot flares at the break point, one at the tear and one a beat later.
  const flareQuad = flashSize * k * FLARE_ROOM;
  const calmScale = calm ? 0.72 : 1;
  const flareAlpha = flat
    ? keys([0, 1], [0.5, 1], [0.93, 0], [1, 0])
    : keys([0, 0.95], [0.28, 1], [0.78, 0.28], [1, 0]);

  fx.shape(tearFlare, {
    name: 'flash', at: t1, dur: FLASH_DUR,
    size: (u) => flareQuad * calmScale * keys([0, 0.55], [0.22, 1], [0.78, 1.06], [1, 1.08])(u),
    rot: slant,
    color: 'core', color2: 'primary', color3: 'accent',
    alpha: flareAlpha,
    glow: soft ? 0.9 : 0.35,
    p: {
      span: 0.68, rise: 0.46, ray: 0.4, thick: 0.086, taper: 1.6,
      core: Math.min(0.3, 0.19 * whiteCore), heat: Math.min(0.92, 0.58 * whiteCore),
      bloom: soft ? 0.8 : 0,
    },
  });
  if (soft && !calm) {
    fx.shape(glow, {
      name: 'flash', at: t1, dur: 0.22,
      size: flashSize * k * 1.55,
      color: 'primary', color2: 'core',
      alpha: keys([0, 0.5], [0.22, 0.72], [1, 0]),
      glow: 1,
      p: { radius: 1, power: 2.4 },
    });
  }

  if (!calm) {
    // The second flash: a slightly smaller, tilted echo a beat later.
    fx.shape(tearFlare, {
      name: 'flash', at: t2, dur: FLASH_DUR,
      size: (u) => flareQuad * 0.84 * keys([0, 0.55], [0.22, 1], [0.78, 1.05], [1, 1.08])(u),
      rot: tilt2,
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: flareAlpha,
      glow: soft ? 0.9 : 0.35,
      p: {
        span: 0.58, rise: 0.56, ray: 0.44, thick: 0.08, taper: 1.7,
        core: Math.min(0.3, 0.185 * whiteCore), heat: Math.min(0.92, 0.55 * whiteCore),
        bloom: soft ? 0.76 : 0,
      },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'flash', at: t2, dur: 0.22,
        size: flashSize * k * 1.32,
        color: 'primary', color2: 'core',
        alpha: keys([0, 0.42], [0.22, 0.6], [1, 0]),
        glow: 1,
        p: { radius: 1, power: 2.4 },
      });
    }
    fx.light({
      name: 'flash', at: t2, dur: 0.22, color: 'accent',
      intensity: keys([0, 1.5], [0.3, 0.9], [1, 0]), radius: (1.8 + flashSize * 0.8) * k,
    });
  }
  fx.light({
    name: 'flash', at: t1, dur: 0.24, color: 'primary',
    intensity: keys([0, 2.2], [0.3, 1.4], [1, 0]), radius: (2.2 + flashSize) * k,
  });

  // ---- 3. Two shock rings, one per flash, the second smaller.
  const ringQuad = ringSize * k * RING_ROOM;
  const ringRadius = (a: number, b: number) => ramp(a / RING_ROOM, b / RING_ROOM, ease.outExpo);
  const ringW = (flat ? 0.085 * Math.sqrt(chunk) : 0.1) / RING_ROOM;
  fx.shape(flashRing, {
    name: 'ring', at: t1, dur: 0.3, size: ringQuad,
    color: 'accent', color2: 'primary', glow: soft ? 0.8 : 0,
    alpha: flat ? 1 : keys([0, 0.95], [0.32, 0.82], [0.92, 0], [1, 0]),
    p: {
      radius: ringRadius(0.14, 0.86),
      width: flat
        ? keys([0, ringW], [0.52, ringW * 0.74], [0.95, 0], [1, 0])
        : ramp(ringW, ringW * 0.12, ease.out),
      bloom: soft ? 0.85 : 0,
    },
  });
  if (!calm) {
    const ringQuad2 = ringSize * k * 0.78 * RING_ROOM;
    const ringW2 = (flat ? 0.075 * Math.sqrt(chunk) : 0.085) / RING_ROOM;
    fx.shape(flashRing, {
      name: 'ring', at: t2, dur: 0.26, size: ringQuad2,
      color: 'primary', color2: 'accent', glow: soft ? 0.8 : 0,
      alpha: flat ? 1 : keys([0, 0.9], [0.3, 0.78], [0.9, 0], [1, 0]),
      p: {
        radius: ringRadius(0.16, 0.84),
        width: flat
          ? keys([0, ringW2], [0.52, ringW2 * 0.72], [0.95, 0], [1, 0])
          : ramp(ringW2, ringW2 * 0.12, ease.out),
        bloom: soft ? 0.8 : 0,
      },
    });
  }

  // ---- 4. Sparks flung out of the tear and its echo, falling under real gravity.
  const sparkSpeed = calm ? 0.55 : 1;
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: t1, emit: 0.05,
    count: Math.max(2, Math.round(sparks * n)),
    life: [0.24, 0.46],
    from: { shape: 'disc', r: 0.16 * k },
    speed: [4.2 * sparkSpeed * (pix ? 0.85 : 1), 10.2 * sparkSpeed],
    drag: 3.2, gravity: 6.4,
    size: pix ? [0.075, 0.12] : [0.07, 0.118],
    aspect: [2.4, 4.8],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.72, 0.68], [1, 0]),
    alphaOver: flat ? undefined : fall(0.3),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.95 : 0.4,
  });
  if (!calm) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: t2 + 0.01, emit: 0.04,
      count: Math.max(2, Math.round(sparks * 0.45 * n)),
      life: [0.2, 0.38],
      from: { shape: 'disc', r: 0.12 * k },
      speed: [3.4, 8.2], drag: 3.4, gravity: 6.2,
      size: pix ? [0.07, 0.11] : [0.064, 0.105],
      aspect: [2.3, 4.4],
      sizeOver: keys([0, 0.35], [0.16, 1], [0.72, 0.65], [1, 0]),
      alphaOver: flat ? undefined : fall(0.3),
      color: ['core', 'primary', 'accent', 'secondary'],
      glow: soft ? 0.9 : 0.4,
    });
  }

  // ---- 5. Frayed thread motes drifting up from the torn ends.
  if (frays >= 1) {
    fx.sprites({
      name: 'frays', sprite: 'flare', at: t1 + 0.03, emit: calm ? 0.08 : 0.14,
      count: Math.max(1, Math.round(frays * n)),
      life: [0.34, 0.55],
      from: { shape: 'box', w: (calm ? 0.4 : 0.7) * k, h: 0.16 * k },
      dir: Math.PI / 2, spread: calm ? 1.1 : 1.5,
      speed: calm ? [0.8, 1.8] : [1.2, 3.0],
      drag: 2.2, gravity: -0.85,
      wobble: calm ? undefined : { amp: 0.13, freq: 2.6 },
      size: [0.09, 0.15],
      sizeOver: keys([0, 0.3], [0.16, 1], [0.7, 0.82], [1, 0]),
      alphaOver: flat ? undefined : fade(0.06, 0.4),
      color: ['accent', 'primary', 'secondary', 'core'],
      glow: soft ? 0.9 : 0.35,
    });
  }

  // ---- Sound, light and camera feel.
  fx.sound('whoosh', { volume: calm ? 0.35 : 0.5, pitch: 0.95 });
  fx.sound('slash', { at: t1, volume: calm ? 0.5 : 0.82, pitch: 1.12 });
  fx.sound('sparkle', { at: t2, volume: calm ? 0.35 : 0.62, pitch: 1.32 });
  fx.sound('hit', { at: t1, volume: calm ? 0.35 : 0.65, pitch: 1 });
  if (!calm) {
    fx.feel({ at: t1, shake: 0.24, hitstop: 34, zoom: 0.03 });
    fx.feel({ at: t2, shake: 0.13, hitstop: 14, zoom: 0.016 });
  }
}

export default defineEffect({
  id: 'energy.ribbon-break-flash',
  title: 'Ribbon break flash',
  category: 'energy',
  kind: 'cord',
  objects: [],
  use: 'Play where a taut ribbon or sash tears apart at a point: two white flashes mark the break while the two halves snap back in curling waves with sparks and frayed thread motes.',
  find: {
    en: ['ribbon break', 'ribbon snap', 'double white flash', 'double flash break', 'sash tears', 'ribbon rip flash', 'tether snap flash', 'white burst snap'],
    zh: ['丝带断裂', '飘带断裂', '双重白光', '双闪白光', '缎带崩断', '断裂闪光'],
  },
  events: ['attack.slash', 'hit.heavy', 'shield.break'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 3.7,
  elemental: true,
  params: {
    span: { default: 2.1, min: 1.2, max: 3.0, about: 'Length of each half of the ribbon from the break point outward, in units.' },
    width: { default: 0.32, min: 0.16, max: 0.5, about: 'Full width of the ribbon band in units.' },
    flashSize: { default: 1.05, min: 0.65, max: 1.55, about: 'Reach of each white flash flare at the break point, in units.' },
    flashGap: { default: 0.16, min: 0.1, max: 0.3, about: 'Delay in seconds between the first white flash and the second.' },
    ringSize: { default: 1.25, min: 0.7, max: 1.9, about: 'Radius the shock rings expand to, in units.' },
    sparks: { default: 20, min: 6, max: 44, about: 'Number of sparks thrown out of the tear and its echo.' },
    frays: { default: 10, min: 0, max: 24, about: 'Frayed thread motes that drift up from the torn ends; 0 for none.' },
    whip: { default: 0.3, min: 0.1, max: 0.55, about: 'How strongly the recoiling ribbon halves wave and curl, in units.' },
    recoil: { default: 0.5, min: 0.25, max: 0.85, about: 'How far the torn ends snap back from the break point, as a share of each half.' },
    whiteCore: { default: 1, min: 0.6, max: 1.6, about: 'Size of the white-hot core of each flash as a multiple of the default; larger values wash more of the flare white.' },
  },
  variants: {
    sunburst: {
      about: 'A radiant golden break: a broader white flash, wide double rings and a denser shower of sparks.',
      colors: ['#ffd24a', '#ff8a1f', '#fff6cc'],
      params: { flashSize: 1.4, ringSize: 1.7, sparks: 36, whip: 0.42, whiteCore: 1.3 },
      shake: 1.3,
    },
    silk: {
      about: 'A slender silk ribbon tearing in pale mint light: a narrow band, a quick double flash and drifting thread motes.',
      colors: ['#59f0c8', '#2b8cff', '#e8fff7'],
      params: { width: 0.16, span: 2.6, flashSize: 0.85, ringSize: 0.95, sparks: 12, frays: 20, whip: 0.22 },
      speed: 1.2,
    },
    quiet: {
      about: 'A plain ribbon snap with a small pale flash and no ring, for calm menus and light scenes.',
      colors: ['#c9d2e0', '#7a8aa8', '#f2f6ff'],
      params: { whiteCore: 0.75, flashSize: 0.72, ringSize: 0.8, sparks: 10, frays: 6, whip: 0.18 },
      parts: { ring: { off: true } },
      volume: 0.7, shake: 0.5,
    },
    slowTear: {
      about: 'A slow, heavy tear: thick purple ribbon halves whip wide and the second flash arrives a beat later.',
      colors: ['#c76bff', '#5a1fb0', '#ff9af2'],
      params: { width: 0.38, whip: 0.5, recoil: 0.8, flashGap: 0.28, flashSize: 1.2, ringSize: 1.4 },
      speed: 0.65,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
