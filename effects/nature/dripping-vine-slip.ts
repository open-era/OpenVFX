import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { groundPuddle, polePost } from '../../shapes/dripping-vine-slip.ts';

type Params = 'height' | 'radius' | 'turns' | 'thickness' | 'slip' | 'leaves' | 'drips' | 'dropSize' | 'ripple';

/** Seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel). */
const D = 3.0;
/** Gap above the coil at the start, and between the coil bottom and the ground once it has slipped. */
const TOP_GAP = 0.14;
const BOTTOM_GAP = 0.52;
const TAIL_LEN = 0.36;
const BURSTS = 9;
const LOOSE = 4;

interface LeafSpec {
  phi: number;
  side: number;
  elev: number;
  phase: number;
  freq: number;
  lenMul: number;
  back: boolean;
}

/** Shared builder for the full and reduced-motion plays; `calm` slows the slip and softens the flutter. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height, radius, turns, thickness, slip: slipParam, leaves, drips, dropSize, ripple } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const H = height * k;
  const rp = radius * k;
  const tw = thickness * k;
  const Rc = rp + tw * 0.95;
  const slip = slipParam * k;
  const topGap = TOP_GAP * k;
  const bottomGap = BOTTOM_GAP * k;
  const T = Math.max(1, turns);
  const totalAng = T * TAU;
  const coilH = Math.max(0.5 * k, H - topGap - bottomGap - slip);
  const phase = fx.rand.range(0, TAU);
  const spinTotal = 0.22 * fx.rand.sign();
  const pSeed = fx.rand.range(0, TAU);
  const phaseT = fx.rand.range(0, TAU);
  const flutMul = calm ? 0.35 : 1;
  const swayMul = calm ? 0.45 : 1;

  // The vine slips down in two starts: a quick drop, a short grab, then it slides away.
  const slide = (u: number): number => {
    if (calm) return ease.inOut(clamp01((u - 0.08) / 0.56));
    const a = ease.inOut(clamp01((u - 0.06) / 0.27));
    const b = ease.outCubic(clamp01((u - 0.40) / 0.21));
    return 0.56 * a + 0.44 * b;
  };
  const spinOf = (u: number): number => spinTotal * slide(u);
  const topAngle = (u: number): number => phase + spinOf(u);
  const coilTop = (u: number): number => H - topGap - slip * slide(u);
  const coilBottom = (u: number): number => coilTop(u) - coilH;
  const slideSpeed = (u: number): number => (slide(u) - slide(Math.max(0, u - 0.04))) / 0.04;

  // Everything is gone a beat before the end of the play, so no theme is left with a ghost.
  const endW = (u: number): number => 1 - ease.in(clamp01((u - 0.90) / 0.085));
  const endA = (u: number): number => 1 - ease.in(clamp01((u - 0.90) / 0.072));
  const endPole = (u: number): number => 1 - ease.in(clamp01((u - 0.90) / 0.075));

  // Leaves growing off the helix at fixed points along the vine.
  const nL = Math.max(1, Math.round(leaves));
  const leafW = tw * 1.65;
  const leafLenBase = leafW * 2.8;
  const leafSpecs: LeafSpec[] = [];
  for (let i = 0; i < nL; i += 1) {
    const raw = totalAng * ((i + 0.55) / nL) + fx.rand.range(-0.12, 0.12);
    const phi = Math.min(totalAng, Math.max(0, raw));
    const th0 = phase + phi;
    const sx0 = Math.sin(th0);
    const side = Math.abs(sx0) > 0.25 ? Math.sign(sx0) : i % 2 === 0 ? 1 : -1;
    leafSpecs.push({
      phi,
      side,
      elev: 0.14 + 0.28 * fx.rand.next(),
      phase: fx.rand.range(0, TAU),
      freq: 0.9 + 0.6 * fx.rand.next(),
      lenMul: 0.82 + 0.30 * fx.rand.next(),
      back: Math.cos(th0) < 0,
    });
  }

  // ---- 1. Wet puddle spreading on the floor around the pole base.
  const Rp = ripple * k;
  const grow = (u: number): number => {
    const t = u * D;
    return ease.outCubic(clamp01((t - 0.06) / 1.85)) * (1 - ease.smooth(clamp01((t - (D - 0.34)) / 0.26)));
  };
  fx.shape(groundPuddle, {
    name: 'puddle', space: 'ground', pos: [0, 0],
    size: [(u) => Rp * 1.14 * grow(u), (u) => Rp * 0.80 * grow(u)],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: soft ? 0.16 : 0,
    p: { ripple: (u) => u * (calm ? 1.3 : 2.4), seed: pSeed, gloss: 1 },
  });

  // ---- 2. The coiled vine. Half-turns alternate between the back of the pole (drawn first) and its front.
  const bandPath = (band: number) => (s: number, u: number): Vec2 => {
    const base = topAngle(u);
    const a = -Math.PI / 2 + band * Math.PI;
    const phiA = Math.max(0, a - base);
    const phiB = Math.min(totalAng, a + Math.PI - base);
    const phi = phiB > phiA ? phiA + (phiB - phiA) * s : phiA;
    return [Rc * Math.sin(base + phi), coilTop(u) - coilH * (phi / totalAng)];
  };
  const lo = phase - Math.abs(spinTotal) - Math.PI / 2;
  const hi = phase + Math.abs(spinTotal) + totalAng + Math.PI / 2;
  const kStart = Math.floor((lo + Math.PI / 2) / Math.PI) - 1;
  const kEnd = Math.ceil((hi + Math.PI / 2) / Math.PI) + 1;
  const bands: { front: boolean; path: (s: number, u: number) => Vec2 }[] = [];
  for (let kb = kStart; kb <= kEnd; kb += 1) {
    bands.push({ front: ((kb % 2) + 2) % 2 === 0, path: bandPath(kb) });
  }

  const drawLeaf = (L: LeafSpec): void => {
    const leafLen = leafLenBase * L.lenMul;
    fx.ribbon({
      name: 'leaves', head: 1, tail: 0, segments: 4,
      width: (u) => leafW * endW(u),
      taper: (s) => Math.sin(Math.PI * s) ** 0.62 * (1 - 0.22 * s),
      color: L.back ? ['secondary', 'secondary', 'primary'] : ['secondary', 'primary', 'accent'],
      alpha: endA, glow: soft ? 0.10 : 0,
      path: (s, u) => {
        const th = topAngle(u) + L.phi;
        const ax = Rc * Math.sin(th);
        const ay = coilTop(u) - coilH * (L.phi / totalAng);
        const flutter = 0.10 * flutMul * Math.sin(TAU * L.freq * u + L.phase);
        const lag = 0.14 * Math.min(1.5, slideSpeed(u));
        const elev = L.elev + flutter + lag;
        const sag = 0.24 * Math.sin(Math.PI * s);
        return [ax + L.side * Math.cos(elev) * leafLen * s, ay + (Math.sin(elev) - sag) * leafLen * s];
      },
    });
  };

  // Back half-turns and the leaves behind the pole.
  for (const b of bands) {
    if (!b.front) {
      fx.ribbon({
        name: 'vine', path: b.path, head: 1, tail: 0, segments: 8,
        width: (u) => tw * endW(u), taper: () => 1,
        color: ['primary', 'secondary', 'primary'], alpha: endA, glow: soft ? 0.10 : 0,
      });
    }
  }
  for (const L of leafSpecs) if (L.back) drawLeaf(L);

  // ---- 3. The wooden pole the vine is wrapped around (an object part).
  fx.shape(polePost, {
    name: 'pole', pos: (u) => [0, (H / 2) * endPole(u)],
    size: [(u) => (rp / 0.88) * endPole(u), (u) => (H / 1.72) * endPole(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.08 : 0,
    p: { seed: pSeed, gloss: 1 },
  });

  // Front half-turns, the loose hanging tail and the leaves in front.
  for (const b of bands) {
    if (b.front) {
      fx.ribbon({
        name: 'vine', path: b.path, head: 1, tail: 0, segments: 8,
        width: (u) => tw * endW(u), taper: () => 1,
        color: ['primary', 'accent', 'primary'], alpha: endA, glow: soft ? 0.13 : 0,
      });
    }
  }
  const tailPath = (s: number, u: number): Vec2 => {
    const th = topAngle(u) + totalAng;
    const xb = Rc * Math.sin(th);
    const yb = coilBottom(u);
    const lag = clamp01(slideSpeed(u) / 1.8);
    const reach = TAIL_LEN * k * (1 - 0.32 * lag);
    const out = Math.sin(th);
    const sway = 0.06 * k * swayMul * Math.sin(TAU * 1.45 * u + phaseT);
    return [
      xb + 0.55 * out * reach * s ** 1.2 + sway * Math.sin(TAU * 0.9 * s) * s,
      yb - reach * s * (1 - 0.12 * s) + 0.018 * k * swayMul * Math.sin(TAU * 2.0 * u + phaseT) * s * s,
    ];
  };
  fx.ribbon({
    name: 'vine', path: tailPath, head: 1, tail: 0, segments: 8,
    width: (u) => tw * 0.95 * endW(u),
    taper: (s) => (1 - 0.55 * s ** 1.25) * clamp01((1 - s) / 0.10),
    color: ['primary', 'accent', 'secondary'], alpha: endA, glow: soft ? 0.13 : 0,
  });
  for (const L of leafSpecs) if (!L.back) drawLeaf(L);

  // ---- 4. Drops shaken loose around the slipping coil, falling under real gravity (3D emitter).
  const dripsN = Math.round(drips * fx.intensity);
  for (let i = 0; i < BURSTS; i += 1) {
    const f = i / (BURSTS - 1);
    const t = 0.14 + f * 1.74;
    const u = t / D;
    const yc = coilTop(u) - coilH * (0.20 + 0.62 * f);
    const cnt = Math.max(1, Math.round((dripsN / BURSTS) * (0.7 + 0.6 * fx.rand.next())));
    fx.sprites({
      name: 'drips', sprite: 'drop', at: t, count: cnt, emit: 0.10,
      life: [0.48, 0.88],
      from: { shape: 'ring', r: Rc, at: [0, yc] },
      flight: { from3d: { shape: 'sphere', at: [0, yc, 0], r: Rc }, tilt: 0.34, dragZ: 1.0, flowZ: 0.08 },
      spread: calm ? 0.35 : 0.85, speed: [0.12 * k, 0.78 * k], drag: 0.9, gravity: 7.5,
      size: [dropSize * 1.05 * k, dropSize * 1.55 * k], aspect: [1.0, 1.28], rot: -Math.PI / 2,
      sizeOver: keys([0, 0.14], [0.15, 1], [0.8, 0.9], [1, 0.3]),
      alphaOver: keys([0, 0.4], [0.10, 1], [0.70, 0.85], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.5 : 0.08,
      each: (p) => { p.alpha *= clamp01((p.y - 0.02) / 0.20); },
    });
  }

  // A few loose leaves tear free as the vine slides and flutter down.
  const petalSize = leafW * 0.60;
  for (let j = 0; j < LOOSE; j += 1) {
    const f = j / (LOOSE - 1);
    const t = 0.42 + f * 1.20;
    const u = t / D;
    const yl = coilTop(u) - coilH * (0.28 + 0.5 * f);
    fx.sprites({
      name: 'leaves', sprite: 'petal', at: t, count: 1,
      life: [1.05, 1.25],
      from: { shape: 'ring', r: Rc, at: [0, yl] },
      spread: 0.5, speed: [0.12 * k, 0.42 * k], drag: 1.4, gravity: 1.5,
      spin: [-3.2, 3.2], rot: [0, TAU], wobble: { amp: 0.16 * swayMul, freq: 4.2 },
      size: [petalSize * 0.9, petalSize * 1.25], aspect: 0.62,
      sizeOver: keys([0, 0.2], [0.12, 1], [0.82, 0.92], [1, 0.2]),
      alphaOver: keys([0, 0.5], [0.1, 1], [0.68, 0.85], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.22 : 0.05,
      each: (p) => { p.alpha *= clamp01((p.y - 0.03) / 0.25); },
    });
  }

  // Sounds: a soft scrape as the vine slides, plips as drops break free and small splashes as they land.
  fx.sound('sweep', { at: calm ? 0.24 : 0.18, volume: 0.22, pitch: calm ? 0.62 : 0.72 });
  for (let i = 0; i < BURSTS; i += 1) {
    const f = i / (BURSTS - 1);
    const t = 0.14 + f * 1.74;
    if (i % 2 === 0) fx.sound('drip', { at: t + 0.06, pitch: 0.89 + 0.16 * (i % 3), volume: 0.2 });
    if (i >= 3 && i % 2 === 1) {
      const u = t / D;
      const yc = coilTop(u) - coilH * (0.20 + 0.62 * f);
      const land = t + Math.sqrt((2 * Math.max(0.1, yc)) / 7.5);
      if (land < D - 0.05) fx.sound('splash', { at: land, pitch: 1.15 + 0.1 * (i % 2), volume: 0.11 });
    }
  }
}

export default defineEffect({
  id: 'nature.dripping-vine-slip',
  title: 'Dripping vine slips down pole',
  category: 'nature',
  use: 'Place at the foot of a slender vertical pole when a wet vine loses its grip and slides down it, shedding drops into a puddle below.',
  find: {
    en: ['dripping vine slips down pole', 'wet vine sliding down a post', 'loose vine sliding down a pole shedding drops', 'creeper slipping off a pole dripping water', 'vine unwinds down a wooden pole'],
    zh: ['滴水的藤蔓顺着杆子滑下', '湿藤蔓从柱子上滑落滴水', '藤蔓沿杆下滑滴落水珠', '缠绕的藤蔓从木杆上滑下'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: D,
  extent: 2.1,
  extentMax: 2.9,
  center: [0, 1.2],
  kind: 'drops',
  objects: ['pole'],
  params: {
    height: { default: 3.0, min: 2.4, max: 3.6, about: 'Height of the pole in units.' },
    radius: { default: 0.15, min: 0.10, max: 0.20, about: 'Half-width of the pole.' },
    turns: { default: 3.5, min: 2.0, max: 5.5, about: 'Turns the vine is coiled around the pole.' },
    thickness: { default: 0.13, min: 0.085, max: 0.18, about: 'Width of the vine stem and its leaves.' },
    slip: { default: 0.9, min: 0.35, max: 1.35, about: 'How far down the pole the vine slips.' },
    leaves: { default: 9, min: 4, max: 14, about: 'Number of leaves growing along the vine.' },
    drips: { default: 54, min: 18, max: 90, about: 'Number of drops shed while the vine slips.' },
    dropSize: { default: 0.10, min: 0.065, max: 0.145, about: 'Size of each falling drop.' },
    ripple: { default: 0.75, min: 0.45, max: 1.2, about: 'Radius of the wet puddle and its ripples at the pole base.' },
  },
  variants: {
    downpour: {
      about: 'A soaked vine slams down a long pole, throwing a heavy spray of big drops into a wide puddle.',
      speed: 0.82,
      colors: ['#4f9bff', '#173a72', '#d6ecff', '#ffffff'],
      params: { height: 3.4, turns: 4.6, slip: 1.15, drips: 90, dropSize: 0.14, ripple: 1.1, leaves: 11 },
    },
    mini: {
      about: 'A short stub of post with a small neat vine that slips a little and drips a few drops.',
      scale: 0.72, speed: 1.15,
      params: { height: 2.4, radius: 0.11, turns: 2.5, thickness: 0.095, slip: 0.55, leaves: 5, drips: 24, dropSize: 0.07, ripple: 0.5 },
    },
    overgrown: {
      about: 'A thick lush vine wrapped many turns around a tall post, with a crown of big leaves.',
      colors: ['#76c62f', '#1f4a16', '#ecff8e', '#fffbe0'],
      params: { height: 3.4, radius: 0.19, turns: 5.5, thickness: 0.175, slip: 1.25, leaves: 14, dropSize: 0.11, ripple: 0.95, drips: 36 },
    },
    dry: {
      about: 'A dry bare vine slides down slowly with no drops and no puddle.',
      speed: 1.35,
      params: { turns: 3.0, leaves: 6, slip: 0.95, height: 2.9 },
      parts: { drips: { off: true }, puddle: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
