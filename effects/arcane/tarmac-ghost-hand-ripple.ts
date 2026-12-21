import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ghostHandPrint, tarmacPlate, tarmacRipple } from '../../shapes/tarmac-ghost-hand-ripple.ts';

type Params =
  | 'radius'
  | 'handSize'
  | 'spread'
  | 'depth'
  | 'echoes'
  | 'travel'
  | 'thickness'
  | 'grain'
  | 'crack'
  | 'grit'
  | 'dust'
  | 'wisps';

const DURATION = 2;
const RIPPLE_UV = 0.88; // ripple quad half-size as a share of the slab half-size
const PRESS = 0.1; // seconds the palm takes to slam flat
const RIPPLE_AT = 0.04;
const ECHO_AT = 0.17;
const CRACK_START = 0.02;
const CRACK_DUR = 1.78;
const PALM_X = 0.02;
const PALM_Y = -0.08;
const HAND_INNER = 0.9; // the hand SDF sits inside 0.9 of its quad
const RIPPLE_START = 0.16;
const RIPPLE_END = 0.84;

/**
 * Shared builder for the full-motion play and the calm reduced-motion version. In reduced motion (`calm`) the
 * trailing echo ripple is dropped, the fingers' bands pulse gently, the chips hop lower and the dust and vapour
 * drift more slowly; the handprint, slab, fractures and sounds stay.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, handSize, spread, depth, echoes, travel, thickness, grain, crack, grit, dust, wisps } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const S = radius * k;
  const H = handSize * k;
  const sr = Math.sqrt(H);
  const Rr = S * RIPPLE_UV;
  const D = DURATION;
  const fan = spread * 2.2;
  const handR = H / S;
  const crackLen = Math.min(0.88, 0.42 + 0.42 * crack);
  const rippleT = travel * (calm ? 1.14 : 1);
  const rippleDur = rippleT + 0.34;
  const echoDur = rippleT * 0.88 + 0.36;
  const quiet = calm ? 0.5 : 1;
  const rings = Math.max(1, Math.round(echoes));
  const palmPlate = (): [number, number] => [PALM_X * HAND_INNER * handR, PALM_Y * HAND_INNER * handR];
  const rippleCx = (PALM_X * HAND_INNER * handR) / RIPPLE_UV;
  const rippleCy = (PALM_Y * HAND_INNER * handR) / RIPPLE_UV;

  const progressAt = (t: number): number => ease.outCubic(clamp01((t - RIPPLE_AT) / rippleT));
  const ampRise = (t: number): number => ease.smooth(clamp01((t - RIPPLE_AT) / 0.05));
  const ampFall = (t: number): number =>
    1 - ease.smooth(clamp01((t - RIPPLE_AT - rippleT * 0.6) / (rippleT * 0.4 + 0.32)));

  // ---- 1. The tarmac slab itself: aggregate, lane paint, pressed dent, fractures and displaced rings.
  const grow = (u: number): number => {
    const t = u * D;
    return ease.outCubic(clamp01(t / 0.08)) * (1 - ease.smooth(clamp01((u - 0.84) / 0.145)));
  };
  fx.shape(tarmacPlate, {
    name: 'tarmac',
    space: 'ground',
    dur: D,
    size: (u) => S * grow(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    p: {
      grain,
      press: (u) => depth * (calm ? 0.85 : 1) * ease.smooth(clamp01((u * D) / PRESS)),
      handR,
      fan,
      wave: (u) => (RIPPLE_START + (RIPPLE_END - RIPPLE_START) * progressAt(u * D)) * RIPPLE_UV,
      rings,
      thick: thickness,
      amp: (u) => 0.036 * quiet * ampRise(u * D) * ampFall(u * D),
      crack: (u) => crackLen * ease.outCubic(clamp01((u * D - CRACK_START) / 0.18)),
      seed: phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Solid cracks raised off the road in three dimensions, radiating from the pressed palm.
  const crackErode = (u: number): number =>
    ease.smooth(clamp01((u * CRACK_DUR - CRACK_DUR * 0.64) / (CRACK_DUR * 0.34)));
  fx.mesh({
    name: 'tarmac',
    geometry: 'cracks',
    at: CRACK_START,
    dur: CRACK_DUR,
    count: 6,
    pos: [0, 0, 0.02],
    size: (u) => S * crackLen * ease.outCubic(clamp01((u * CRACK_DUR - 0.02) / 0.2)),
    variation: 0.42,
    speed: 0,
    lift: 0,
    gravity: 0,
    spin: 0,
    rot: 0,
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    rim: 0.55,
    emissive: 0.28,
    erode: crackErode,
    fallback: 'none',
  });

  // ---- 3. Ripple crests spreading across the ground, with a fainter trailing echo.
  const rippleLayer = (at: number, dur: number, ringCount: number, ampScale: number, thick: number): void => {
    fx.shape(tarmacRipple, {
      name: 'ripple',
      space: 'ground',
      at,
      dur,
      size: Rr,
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: soft ? 0.35 : 0,
      p: {
        cx: rippleCx,
        cy: rippleCy,
        start: RIPPLE_START,
        progress: (u) => ease.outCubic(clamp01((u * dur) / rippleT)),
        rings: ringCount,
        thick,
        amp: (u) => {
          const tt = u * dur;
          const rise = ease.smooth(clamp01(tt / 0.05));
          const fall = 1 - ease.smooth(clamp01((tt - rippleT * 0.6) / (rippleT * 0.4 + 0.32)));
          return ampScale * quiet * rise * fall;
        },
        solid: flat ? 1 : 0,
        seed: phase + at * 1.7,
      },
    });
  };
  rippleLayer(RIPPLE_AT, rippleDur, rings, 1, thickness);
  if (!calm) rippleLayer(ECHO_AT, echoDur, Math.max(1, rings - 1), 0.62, thickness * 0.85);

  // ---- 4. The spectral handprint: slams in a little oversized, glows, pulses and dissolves from the edges inward.
  const erode = keys([0, 0], [0.68, 0], [0.985, 1], [1, 1]);
  fx.shape(ghostHandPrint, {
    name: 'hand',
    space: 'ground',
    dur: D,
    size: (u) => H * (1 + 0.16 * (1 - ease.outCubic(clamp01((u * D) / PRESS)))),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.55 : 0,
    p: {
      width: 0.068,
      glow: 0.55,
      erode,
      spread,
      pulse: (u) => (calm ? 0.45 : 1.8) * u,
      solid: flat ? 1 : 0,
      flash: (u) => (calm ? 0.4 : 1) * Math.pow(1 - clamp01((u * D) / 0.2), 2.2),
      phase,
    },
  });

  // A short spectral light under the print that fades as the press settles.
  const lightPulse = keys([0, 1], [0.09, 0.52], [0.55, 0.18], [1, 0]);
  fx.light({
    name: 'hand',
    color: 'primary',
    pos: [0, 0.15],
    radius: 3.4 * H,
    intensity: (u) => (calm ? 0.65 : 1) * lightPulse(u) * (0.65 + 0.35 * depth),
  });

  // ---- 5. Asphalt chips and shards kicked up around the hand, arcing back down under gravity.
  fx.sprites({
    name: 'grit',
    sprite: 'shard',
    at: 0.03,
    emit: 0.07,
    count: Math.max(1, Math.round(grit * fx.intensity)),
    life: [0.42, 0.82],
    from: { shape: 'disc', at: [0, 0.08 * H], r: 0.72 * H },
    flight: { from3d: { shape: 'sphere', at: [0, 0.08 * H, 0], r: 0.3 * H }, tilt: 0.22 },
    dir: Math.PI / 2,
    spread: 2.15,
    speed: [1.15 * k * (calm ? 0.55 : 1), 3.1 * k * (calm ? 0.55 : 1)],
    gravity: 8.2,
    drag: 0.75,
    size: [0.085 * sr, 0.16 * sr],
    sizeOver: (u) => 1 - 0.55 * u * u,
    alphaOver: fade(0.04, 0.42),
    rot: [0, 6.2831853],
    spin: [-9, 9],
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.45 : 0.1,
  });

  // ---- 6. Fine tarmac dust lifted in a low three-dimensional cloud around the print that settles back down.
  fx.field({
    name: 'dust',
    space: 'ground',
    at: 0.05,
    emit: 0.14,
    count: Math.max(1, Math.round(dust * fx.intensity)),
    life: [0.42, 0.78],
    sprite: 'mote',
    from3d: { shape: 'box', at: [0, 0, 0.045], w: 1.9 * H, h: 1.9 * H, d: 0.06 * H },
    from: { shape: 'box', at: [0, 0], w: 1.9 * H, h: 1.9 * H },
    speed: [(calm ? 0.22 : 0.42) * k, (calm ? 0.72 : 1.35) * k],
    tilt: calm ? 0.26 : 0.44,
    gravityZ: -(calm ? 1.4 : 2.4),
    drag: 1.7,
    dragZ: 1.3,
    size: [0.085 * sr, 0.15 * sr],
    sizeOver: (u) => 1 - 0.35 * u,
    alphaOver: fade(0.14, 0.5),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.42 : 0.06,
  });

  // ---- 7. Spectral vapour puffs drifting upward off the handprint.
  fx.sprites({
    name: 'wisps',
    sprite: flat ? 'mote' : 'puff',
    at: 0.15,
    emit: 0.4,
    count: Math.max(1, Math.round(wisps * fx.intensity)),
    life: [0.42, 0.78],
    from: { shape: 'ring', at: [0, 0.12 * H], r: 0.55 * H },
    flight: { from3d: { shape: 'sphere', at: [0, 0.12 * H, 0.1 * H], r: 0.4 * H }, tilt: 0.18 },
    speed: [0.05 * k, 0.28 * k],
    gravity: -(calm ? 0.6 : 1.7),
    drag: 1.05,
    size: [0.09 * sr * (flat ? 0.75 : 1.3), 0.2 * sr * (flat ? 0.75 : 1.3)],
    sizeOver: (u) => Math.sin(Math.PI * Math.min(1, u)),
    alphaOver: fade(0.14, 0.48),
    wobble: { amp: 0.04 * H, freq: 1.6 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.3 : 0.05,
  });

  fx.sound('hit', { at: 0.01, pitch: 0.64, volume: 0.55 });
  fx.sound('sweep', { at: 0.05, pitch: 0.58, volume: 0.22 });
  fx.sound('hiss', { at: 0.12, pitch: 0.72, volume: 0.18 });
  fx.feel({ at: 0.02, shake: calm ? 0.05 : 0.15, zoom: calm ? 0 : 0.02 });
}

export default defineEffect({
  id: 'arcane.tarmac-ghost-hand-ripple',
  title: 'Tarmac ghost hand ripple',
  category: 'arcane',
  use: 'Play at road level when a spectral hand slams flat onto tarmac, branding a glowing handprint and sending ripples, dust and grit across the asphalt.',
  find: {
    en: ['tarmac ghost hand ripple', 'ghost hand print on tarmac', 'spectral hand pressing asphalt', 'ghostly handprint road ripples', 'phantom palm print on road'],
    zh: ['柏油路上的幽灵手印波纹', '幽灵手按在柏油路面荡开涟漪', '沥青路面鬼手波纹', '柏油路幽灵手掌印记', '幽灵巴掌拍出路面波纹'],
  },
  events: ['spell.cast', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.42,
  extentMax: 2.85,
  kind: 'rings',
  objects: ['tarmac'],
  elemental: true,
  params: {
    radius: { default: 2.3, min: 1.95, max: 2.75, about: 'Half-size of the tarmac slab the press spreads across, in units.' },
    handSize: { default: 1.1, min: 0.78, max: 1.4, about: 'Half-size of the spectral handprint in units.' },
    spread: { default: 0.09, min: 0.02, max: 0.16, about: 'How far the five fingers fan apart from the palm.' },
    depth: { default: 0.9, min: 0.4, max: 1.35, about: 'How deep the hand presses into the tarmac and how strong its dent and light are.' },
    echoes: { default: 4, min: 2, max: 6, about: 'Number of concentric ripple crests spreading across the road.' },
    travel: { default: 0.58, min: 0.42, max: 0.9, about: 'Seconds for the ripple front to reach the edge of the slab.' },
    thickness: { default: 0.45, min: 0.2, max: 0.75, about: 'Width of each ripple crest as a share of the spacing between crests.' },
    grain: { default: 1, min: 0.35, max: 1.7, about: 'Coarseness of the tarmac aggregate and surface speckle.' },
    crack: { default: 0.86, min: 0.35, max: 1.4, about: 'Reach and boldness of the fractures spreading out from the palm.' },
    grit: { default: 46, min: 10, max: 80, about: 'Number of asphalt chips and shards kicked up when the hand lands.' },
    dust: { default: 210, min: 60, max: 360, about: 'Number of fine tarmac dust grains lifted around the print.' },
    wisps: { default: 15, min: 5, max: 28, about: 'Number of spectral vapour puffs drifting up off the print.' },
  },
  variants: {
    poltergeist: {
      about: 'A fast violent splay of the fingers with six quick cyan ripples and a storm of grit and vapour.',
      colors: ['#4fe0ff', '#173a5c', '#9df3ff', '#f2ffff'],
      params: { radius: 2.5, handSize: 1.32, spread: 0.155, depth: 1.25, echoes: 6, travel: 0.42, thickness: 0.36, grit: 74, dust: 320, wisps: 27, crack: 1.25 },
      speed: 0.92,
    },
    heavy: {
      about: 'A slow crushing stamp with a huge hand, deep dent, broad thick rings and an ember-orange palette.',
      colors: ['#ff8a3d', '#4b1d14', '#ffd08a', '#fff3df'],
      params: { radius: 2.75, handSize: 1.4, spread: 0.13, depth: 1.35, echoes: 3, travel: 0.88, thickness: 0.75, grit: 76, dust: 320, wisps: 10, grain: 1.45, crack: 1.35 },
      speed: 0.88,
    },
    imprint: {
      about: 'A quiet lingering handprint brand with just two slow rings and no dust or rising vapour.',
      parts: { dust: { off: true }, wisps: { off: true } },
      params: { radius: 1.95, handSize: 1.28, spread: 0.06, depth: 1.3, echoes: 2, travel: 0.86, thickness: 0.3, grit: 12, crack: 1.1, grain: 0.8 },
      speed: 0.86,
    },
    fog: {
      about: 'A misty cold press with many rising vapour puffs and rings but no flying grit.',
      colors: ['#c7f6ff', '#3d6772', '#e9ffff', '#ffffff'],
      parts: { grit: { off: true } },
      params: { handSize: 0.98, spread: 0.13, depth: 0.6, echoes: 5, travel: 0.72, thickness: 0.5, dust: 200, wisps: 28, grain: 0.7, crack: 0.55 },
    },
    bare: {
      about: 'The ghost handprint and its ripples alone, for a road the game already draws itself.',
      parts: { tarmac: { off: true } },
      params: { handSize: 1.2, spread: 0.1, depth: 1, echoes: 4, travel: 0.62, thickness: 0.5, grit: 50, dust: 140, wisps: 20, crack: 0.8 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
