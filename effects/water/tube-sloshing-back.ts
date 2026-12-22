import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { glassTube, meniscus, sheen } from '../../shapes/water-tube-sloshing-back.ts';

type Control = 'length' | 'radius' | 'fill' | 'surge' | 'wave' | 'rocks' | 'bubbleCount' | 'bubbleSize';

const DURATION = 2.4;
const SURGE_START = 0.09;
const SURGE_END = 0.54;
const CAP_SEGMENTS = 10;

/** A rounded capsule turned around the lathe axis, from -h to +h with radius r. */
function capsuleProfile(r: number, h: number): readonly [number, number][] {
  const e = Math.min(h, r * 0.95);
  return [
    [0, -h],
    [0.38 * r, -h + e * 0.13],
    [0.72 * r, -h + e * 0.38],
    [0.93 * r, -h + e * 0.64],
    [r, -h + e],
    [r, h - e],
    [0.93 * r, h - e * 0.64],
    [0.72 * r, h - e * 0.38],
    [0.38 * r, h - e * 0.13],
    [0, h],
  ];
}

/** Unit spheroid, longer along the axis, for the bulge that piles up at the back end. */
const BULGE_PROFILE: readonly [number, number][] = [
  [0, -1.1], [0.5, -1.02], [0.86, -0.75], [1, -0.35], [1, 0.35], [0.86, 0.75], [0.5, 1.02], [0, 1.1],
];

/** Elongated crest blob that rides on top of the column as the wave travels back. */
const CREST_PROFILE: readonly [number, number][] = [
  [0, -2.2], [0.46, -2.02], [0.82, -1.38], [1, -0.62], [1, 0.62], [0.82, 1.38], [0.46, 2.02], [0, 2.2],
];

function slosh(fx: Fx<Control>, calm: boolean): void {
  const p = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const L = p.length * k;
  const R = p.radius * k;
  const standH = R * 1.15;
  const H0 = standH + R;
  const wY = H0 - R * 0.03;
  const inner = L - R * 0.18;
  const rC = R * 0.7;
  const hl = Math.max(rC * 1.1, Math.min(inner * 0.95, p.fill * inner * 0.98));
  const travel = Math.max(0, 2 * (inner - hl)) * p.surge * (calm ? 0.36 : 1);
  const fitTilt = Math.asin(Math.min(0.95, (R * 0.24) / Math.max(hl, 0.05)));
  const wave = Math.min(p.wave * k, R * 0.3);
  const tiltAmp = Math.min((wave * 0.8) / Math.max(R, 0.08), fitTilt) * (calm ? 0.4 : 1);
  const rocks = Math.max(1, Math.round(p.rocks));
  const phase = fx.rand.angle();
  const jit = fx.rand.next();
  const flat = fx.look.solid > 0;
  const open = (u: number): number => {
    const t = Math.min(1, u / 0.04, (0.96 - u) / 0.14);
    return t <= 0 ? 0 : t * t * (3 - 2 * t);
  };
  const slide = (u: number): number => {
    if (u <= SURGE_START) return 0;
    if (u < SURGE_END) return ease.inOut(clamp01((u - SURGE_START) / (SURGE_END - SURGE_START)));
    const q = clamp01((u - SURGE_END) / (1 - SURGE_END));
    const swing = calm ? 0.35 : 1;
    return Math.max(0, 1 - 0.46 * (1 - Math.exp(-1.9 * q))
      - 0.3 * Math.exp(-2.6 * q) * (1 - Math.cos(TAU * rocks * q)) * swing);
  };
  const xC = (u: number): number => inner - hl - travel * slide(u);
  const headX = (u: number): number => xC(u) + hl;
  const tilt = (u: number): number => tiltAmp * (2 * slide(u) - 1);
  const backR = (u: number): number => R * (0.42 + 0.32 * slide(u));
  const backX = (u: number): number => Math.max(-inner + 1.05 * backR(u), xC(u) - hl + backR(u) * 0.55);
  const crestR = R * 0.36;
  const crestLift = (u: number): number => {
    const s = slide(u);
    const base = 0.35 + 0.65 * s;
    const osc = u < SURGE_END ? 1 : 0.62 + 0.38 * Math.cos(TAU * rocks * (u - SURGE_END) / (1 - SURGE_END) + phase * 0.2);
    return clamp01(base * osc);
  };
  const crestX = (u: number): number => xC(u) + hl * 0.48 + Math.sin(phase + u * TAU * (rocks + 1)) * hl * 0.06;
  const crestZ = (u: number): number => wY + rC * 0.66 + wave * 0.5 * crestLift(u)
    + Math.sin(phase + u * TAU * rocks) * R * 0.014;

  const capsuleGeo = { kind: 'lathe' as const, segments: CAP_SEGMENTS, profile: capsuleProfile(rC, hl) };
  const bulgeGeo = { kind: 'lathe' as const, segments: CAP_SEGMENTS, profile: BULGE_PROFILE };
  const crestGeo = { kind: 'lathe' as const, segments: CAP_SEGMENTS, profile: CREST_PROFILE };

  // Water column: a solid capsule confined to the bore, surging from the front to the back cap.
  fx.mesh({
    name: 'water', geometry: capsuleGeo, size: 1, pos: u => [xC(u), 0, wY], tilt: u => Math.PI / 2 + tilt(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.18,
    alpha: open, fallback: 'none',
  });
  fx.mesh({
    name: 'water', geometry: bulgeGeo, size: u => backR(u), pos: u => [backX(u), 0, wY],
    tilt: Math.PI / 2, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.14,
    alpha: open, fallback: 'none',
  });
  fx.mesh({
    name: 'water', geometry: crestGeo, size: u => crestR, pos: u => [crestX(u), 0, crestZ(u)],
    tilt: Math.PI / 2, color: 'accent', color2: 'accent', color3: 'core', rim: 0.7, emissive: 0.34,
    alpha: open, fallback: 'none',
  });
  fx.shape(meniscus, {
    name: 'water', pos: u => [headX(u) - rC * 0.72, wY, 0], facing: [1, 0, 0],
    size: rC * 1.12, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.2, alpha: open,
    p: { radius: 0.84, rim: 0.11 },
  });
  fx.shape(sheen, {
    name: 'water', pos: u => [xC(u), wY + rC * 0.7, rC * 0.56], facing: 'camera',
    size: [hl * 0.66, rC * 0.19] as const, color: 'primary', color2: 'accent',
    glow: 0.4, alpha: u => 0.88 * open(u), p: { stretch: 0.86, thick: 0.52 },
  });

  // Glass tube: end hoops and wall glints in 3D, a clear tube outline in the flat themes.
  if (!flat) {
    for (const hx of [-L, L]) {
      fx.mesh({
        name: 'tube', geometry: 'ring3', size: R, pos: [hx, 0, H0], tilt: Math.PI / 2,
        color: 'secondary', color2: 'primary', color3: 'core', rim: 0.6, emissive: 0.22, alpha: open,
        fallback: 'none',
      });
    }
    fx.shape(sheen, {
      name: 'tube', pos: [-L * 0.12, H0 + R * 0.84, R * 0.5], facing: 'camera',
      size: [L * 0.82, R * 0.17] as const, color: 'primary', color2: 'core',
      glow: 0.42, alpha: u => 0.9 * open(u), p: { stretch: 0.86, thick: 0.42 },
    });
    fx.shape(sheen, {
      name: 'tube', pos: [L * 0.16, H0 - R * 0.84, R * 0.5], facing: 'camera',
      size: [L * 0.58, R * 0.15] as const, color: 'primary', color2: 'core',
      glow: 0.36, alpha: u => 0.7 * open(u), p: { stretch: 0.86, thick: 0.4 },
    });
  } else {
    fx.shape(glassTube, {
      name: 'tube', pos: [0, H0, 0], facing: 'upright',
      size: [L * 1.04, R * 1.04] as const, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, alpha: open, p: { span: L / R, radius: 0.86 },
    });
  }
  for (const sx of [-L * 0.66, L * 0.66]) {
    fx.mesh({
      name: 'stand', geometry: 'column', size: standH, pos: [sx, 0, 0],
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.06,
      alpha: open, fallback: 'none',
    });
  }
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 0, 0.006],
    size: [L * 0.92, R * 0.5] as const, color: 'secondary', color2: 'secondary',
    alpha: u => 0.45 * open(u), glow: 0, p: { radius: 0.88, hole: -0.1, bloom: 0 },
  });

  // Air bubbles and froth carried back through the water.
  const count = Math.max(0, Math.round(p.bubbleCount * fx.intensity));
  const bx = (0.36 + jit * 0.08) * L;
  fx.sprites({
    name: 'bubbles', sprite: 'ring', at: 0.08, emit: 0.92, count,
    life: calm ? [0.55, 1.05] : [0.45, 0.95],
    from: { shape: 'disc', at: [bx, wY], r: R * 0.34 },
    flight: { from3d: { shape: 'sphere', at: [bx, wY, 0], r: R * 0.34 } },
    dir: Math.PI, spread: 0.55, speed: [0.4 * k, 1.25 * k], drag: 1.5,
    size: [p.bubbleSize * 0.6 * k, p.bubbleSize * 1.05 * k],
    color: ['accent', 'core', 'primary'], alphaOver: fade(0.14, 0.5), glow: 0.5,
  });
  fx.sprites({
    name: 'bubbles', sprite: 'mote', at: 0.58, emit: 0.62, count: Math.max(0, Math.round(p.bubbleCount * 0.8 * fx.intensity)),
    life: [0.35, 0.7],
    from: { shape: 'disc', at: [L * 0.5, wY + R * 0.18], r: R * 0.24 },
    flight: { from3d: { shape: 'sphere', at: [L * 0.5, wY + R * 0.18, 0], r: R * 0.24 } },
    dir: Math.PI, spread: 0.6, speed: [0.6 * k, 1.7 * k], drag: 1.6,
    size: [p.bubbleSize * 0.25 * k, p.bubbleSize * 0.5 * k],
    color: ['accent', 'core'], alphaOver: fade(0.1, 0.36), glow: 0.7,
  });

  fx.sound('water', { at: 0.02, volume: 0.35 });
  fx.sound('splash', { at: DURATION * SURGE_END + 0.04, volume: 0.55 });
}

export default defineEffect({
  id: 'water.tube-sloshing-back',
  title: 'Water sloshing back in a tube',
  category: 'water',
  use: 'Place at the middle of a horizontal glass tube or pipe gauge when the water inside surges back and sloshes against the far end.',
  find: {
    en: ['water sloshing back inside tube', 'water surging back in a tube', 'liquid sloshing in glass tube', 'back surge in tube', 'sloshing tube'],
    zh: ['管内水回涌', '玻璃管中水晃荡回冲', '水管内水浪回涌', '水在管中回摆'],
  },
  events: ['water.splash'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  center: [0, 0.53],
  extent: 1.28,
  extentMax: 1.52,
  kind: 'liquid',
  objects: ['tube'],
  params: {
    length: { default: 1.15, min: 0.85, max: 1.45, about: 'Half-length of the glass tube in effect units.' },
    radius: { default: 0.34, min: 0.26, max: 0.42, about: 'Radius of the tube bore.' },
    fill: { default: 0.64, min: 0.5, max: 0.88, about: 'How much of the tube the water column fills before it surges back.' },
    surge: { default: 0.85, min: 0.35, max: 1, about: 'How far the water column travels back along the tube, as a share of its slack.' },
    wave: { default: 0.06, min: 0.02, max: 0.1, about: 'Height of the sloshing crest in effect units.' },
    rocks: { default: 2, min: 1, max: 3, about: 'Number of rebound swings after the water reaches the back end.' },
    bubbleCount: { default: 20, min: 0, max: 34, about: 'How many bubbles stream back through the water, 0 for none.' },
    bubbleSize: { default: 0.075, min: 0.035, max: 0.1, about: 'Radius of the bubbles carried in the water.' },
  },
  variants: {
    deepSurge: {
      about: 'A longer, wider tube slams a heavy wave into the back end under a tall crest.',
      colors: ['#2a7fd4', '#123a7a', '#8fe6ff', '#f2ffff'],
      params: { length: 1.3, radius: 0.39, fill: 0.72, surge: 0.95, wave: 0.085, bubbleCount: 26, bubbleSize: 0.075 },
    },
    gentle: {
      about: 'A short calm tube rocks a small quiet wave back and forth with only a few bubbles.',
      colors: ['#5fd3c4', '#1d6b7a', '#d6fff4'],
      speed: 0.85,
      params: { length: 0.92, radius: 0.3, fill: 0.58, surge: 0.45, wave: 0.03, rocks: 1, bubbleCount: 6, bubbleSize: 0.04 },
    },
    frothy: {
      about: 'An agitated tube churns a dense stream of big bubbles back through the surge.',
      colors: ['#3fb7ff', '#1a4fa0', '#c9f4ff', '#ffffff'],
      params: { surge: 0.9, wave: 0.08, rocks: 3, bubbleCount: 32, bubbleSize: 0.095 },
    },
    slenderGauge: {
      about: 'A long narrow gauge tube carries a thin quick surge back to its far end.',
      colors: ['#8fe06a', '#1e6135', '#e6ffc9'],
      speed: 0.9,
      params: { length: 1.42, radius: 0.27, fill: 0.6, surge: 0.88, wave: 0.045, rocks: 3, bubbleCount: 10, bubbleSize: 0.036 },
    },
  },
  build(fx) { slosh(fx, false); },
  reduced(fx) { slosh(fx, true); },
});
