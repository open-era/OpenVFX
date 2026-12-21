import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { beamCone, beamHalo, torchBody, torchFlare, torchLens } from '../../shapes/flashlight-beam-shrinks-red.ts';

type Params = 'beamLength' | 'spread' | 'shrink' | 'redStart' | 'flicker' | 'glow' | 'lensSize' | 'motes';

const DURATION = 2.4;

function make(fx: Fx<Params>, calm: boolean): void {
  const { beamLength, spread, shrink, redStart, flicker, glow, lensSize, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'bad' : 'core');

  const ph1 = fx.rand.range(0, 1);
  const ph2 = fx.rand.range(0, 1);
  const phase = fx.rand.range(0, 1);
  const flareRot = fx.rand.range(-0.45, 0.45) + (fx.rand.range(0, 1) < 0.5 ? 0 : 0.7853982);

  const ls = lensSize * k;
  const lensR = 0.16 * ls;
  const L0 = beamLength * k;
  const A0 = spread;
  const shrinkAmt = calm ? shrink * 0.62 : shrink;
  const flickAmt = calm ? 0 : flicker;

  // Contraction: gentle at first, accelerating as the beam dies.
  const contract = (u: number): number => shrinkAmt * clamp01(0.30 * u + 0.70 * u * u);
  // Everything is gone before the play ends, so stepped themes hold nothing at the end.
  const endK = (u: number): number => 1 - ease.smooth(clamp01((u - 0.86) / 0.09));
  const redAt = (u: number): number => ease.smooth(clamp01((u - redStart) / Math.max(0.12, 0.82 - redStart)));
  const sputter = (u: number): number => {
    if (flickAmt <= 0 || u < 0.26) return 1;
    const w = clamp01((u - 0.26) / 0.68);
    const a = 0.5 + 0.5 * Math.sin(TAU * (3.3 * u + ph1));
    const b = 0.5 + 0.5 * Math.sin(TAU * (5.4 * u + ph2));
    const pulse = Math.max(Math.pow(a, 6), Math.pow(b, 8) * 0.8);
    return 1 - flickAmt * (0.42 + 0.58 * w) * pulse * 0.66;
  };
  const powerAt = (u: number): number => (1 - 0.16 * u) * sputter(u);
  const lenAt = (u: number): number => L0 * (1 - contract(u)) * endK(u);
  const angAt = (u: number): number => A0 * (1 - contract(u));
  // Half-height of the cone at its far end (lens radius plus splay), in effect units.
  const wing = (u: number): number => lensR + lenAt(u) * Math.tan(angAt(u));

  // ---- 1. Main cone of the beam
  fx.shape(beamCone, {
    name: 'beam',
    pos: (u) => [0.5 * lenAt(u), 0],
    size: [(u) => 0.525 * lenAt(u), (u) => 1.34 * wing(u)],
    color: hot('beam'), color2: 'primary', color3: 'bad',
    glow: soft ? 0.62 : 0.08,
    p: { head: (u) => lensR / (wing(u) * 1.34), end: 1 / 1.34, power: powerAt, red: redAt, phase },
  });

  // ---- 2. Outer halo or rim hugging the cone
  fx.shape(beamHalo, {
    name: 'beam',
    pos: (u) => [0.5 * lenAt(u), 0],
    size: [(u) => 0.525 * lenAt(u), (u) => 1.62 * wing(u)],
    color: 'secondary', color2: 'accent', color3: 'bad',
    glow: soft ? 0.78 : 0.06,
    p: { head: (u) => lensR / (wing(u) * 1.62), end: 1 / 1.62, power: powerAt, red: redAt },
  });

  // ---- 3. Star-spiked lens flare at the torch head
  fx.shape(torchFlare, {
    name: 'lensGlow',
    pos: [0, 0],
    size: (u) => 0.58 * glow * k * (0.55 + 0.45 * powerAt(u)) * endK(u),
    color: hot('lensGlow'), color2: 'accent', color3: 'bad',
    glow: soft ? 0.9 : 0.08,
    p: { power: powerAt, red: redAt, rot: flareRot },
  });

  // ---- 4. Flashlight body and its lens window (the object the effect happens to)
  const torchScale = (u: number): number => 0.72 * ls * endK(u);
  const torchX = (u: number): number => -0.504 * ls * endK(u);
  fx.shape(torchBody, {
    name: 'torch',
    pos: (u) => [torchX(u), 0],
    size: torchScale,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.1 : 0,
  });
  fx.shape(torchLens, {
    name: 'torch',
    pos: (u) => [torchX(u), 0],
    size: torchScale,
    color: hot('torch'), color2: 'bad', color3: 'primary',
    glow: soft ? 0.7 : 0.05,
    p: { power: powerAt, red: redAt },
  });

  // ---- 5. Dust motes drifting through the beam
  if (motes > 0) {
    const emit = 1.55;
    fx.sprites({
      name: 'motes', sprite: 'mote',
      count: Math.round(motes * n * emit), emit,
      life: [0.42, 0.72],
      from: { shape: 'box', w: 0.42 * k, h: 0.5 * k, at: [0.46 * k, 0] },
      dir: 0, spread: 0.34,
      speed: [1.1 * k, 2.7 * k],
      gravity: 0.28,
      drag: 1.25,
      wobble: calm ? undefined : { amp: 0.055 * k, freq: 1.6 },
      size: [0.048 * k, 0.09 * k],
      aspect: [1.1, 1.9],
      rot: 'velocity',
      sizeOver: keys([0, 0.12], [0.16, 1], [0.70, 0.86], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0], [0.1, 0.82], [0.72, 0.72], [1, 0]),
      color: ['primary', 'secondary', 'bad'],
      glow: soft ? 0.85 : 0.12,
    });
  }

  fx.sound('click', { at: 0.02, pitch: 1.12, volume: 0.34 });
  fx.sound('hum', { at: 0.02, pitch: 0.72, volume: 0.2 });
  fx.sound('tick', { at: 0.86, pitch: 1.25, volume: 0.22 });
  fx.sound('tick', { at: 1.42, pitch: 0.95, volume: 0.2 });
  fx.sound('pop', { at: 2.02, pitch: 0.62, volume: 0.3 });
}

export default defineEffect({
  id: 'light.flashlight-beam-shrinks-red',
  title: 'Failing flashlight beam',
  category: 'light',
  use: 'Place at a flashlight lens to show the torch losing power: its beam narrows and shrinks while the light turns red and sputters out.',
  find: {
    en: [
      'flashlight beam shrinks turning red',
      'failing flashlight beam turns red',
      'dying torch beam shrinking red',
      'flashlight losing power red beam',
      'beam narrows and turns red',
      'torch battery dying red light',
    ],
    zh: ['手电筒光束缩小变红', '手电筒快没电变红', '光束缩小变红', '手电筒灯光变红', '手电筒电量不足光束收窄'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  extentMax: 2.55,
  center: [1.1, 0],
  elemental: false,
  kind: 'lightcast',
  objects: ['torch'],
  params: {
    beamLength: { default: 3, min: 2.2, max: 3.6, about: 'Reach of the full beam in units before it starts to fail.' },
    spread: { default: 0.3, min: 0.18, max: 0.4, about: 'Half-angle of the full beam in radians.' },
    shrink: { default: 0.8, min: 0.55, max: 0.92, about: 'Share of its length and width the beam loses as it fails.' },
    redStart: { default: 0.2, min: 0.02, max: 0.5, about: 'Point in the play, 0 to 1, where the beam begins turning red.' },
    flicker: { default: 0.65, min: 0, max: 1, about: 'Strength of the failing sputter dips; 0 for a steady beam.' },
    glow: { default: 1, min: 0.5, max: 1.6, about: 'Size and strength of the lens flare around the torch head.' },
    lensSize: { default: 1, min: 0.82, max: 1.2, about: 'Size of the flashlight body and its lens.' },
    motes: { default: 14, min: 0, max: 28, about: 'Dust motes lit in the beam per second; 0 for none.' },
  },
  variants: {
    dyingFast: {
      about: 'A torch on its last cell snaps shut quickly with heavy sputter and almost no dust.',
      params: { shrink: 0.9, redStart: 0.03, flicker: 1, glow: 0.85, motes: 6 },
      speed: 1.35,
    },
    warmSteady: {
      about: 'A steady incandescent torch dims smoothly to a warm amber with no sputter.',
      colors: ['#ffd27a', '#ff9a4d', '#ffe9c8', '#fff6e0'],
      params: { shrink: 0.68, redStart: 0.3, flicker: 0, motes: 10 },
      speed: 0.85,
    },
    wideFlood: {
      about: 'A wide floodlight beam contracts from a broad sheet to a tight point amid dense dust.',
      params: { beamLength: 3.4, spread: 0.4, shrink: 0.88, glow: 1.45, lensSize: 1.14, flicker: 0.45, motes: 24 },
    },
    dimTorch: {
      about: 'A small dim keychain torch whose narrow weak beam reddens and gutters out.',
      params: { beamLength: 2.25, spread: 0.18, glow: 0.55, lensSize: 0.84, flicker: 0.8, shrink: 0.86, motes: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
