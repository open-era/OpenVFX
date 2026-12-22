import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { billow as cloudBank } from '../../shapes/matter.ts';

type Params = 'width' | 'hang' | 'tall' | 'lump' | 'rain' | 'slant' | 'streak' | 'glow' | 'splash' | 'wisps';

// 6 s: a whole number of drawings in the stepped themes (90 at 15 fps, 72 at 12 fps) and of every particle life.
const PERIOD = 6;

/** A storm bank hanging low over wet ground, lit crimson from inside and pouring a heavy rain onto the floor. */
function downpour(fx: Fx<Params>, calm: boolean): void {
  const { width, hang, tall, lump, rain, slant, streak, glow: glowPower, splash, wisps } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const motion = calm ? 0.28 : 1;
  const swayAmp = 0.045 * motion;
  const w = width * k;
  const th = tall * k;
  const lowY = hang * k;
  const cy = lowY + 0.54 * th;
  const rainTop = lowY + 0.18 * th;
  const drag = 4;
  const snap = keys([0, 1], [0.3, 0], [1, 0]);
  const pulse = (u: number, shift = 0): number => 1 + (calm ? 0.04 : 0.1) * Math.sin(TAU * (u + shift));
  const weight = (pixel ? 1 : flat ? 1.35 : 1) / Math.sqrt(fx.look.chunk);

  // ---- cloud: three low banks in space (back crown, broad belly and a front roll nearer the viewer), each a
  // ray-marched volume whose ordinary fallback is the same underlit cloud bank in the 2D view. The light swings
  // from below so the belly of the cloud glows crimson while its crown stays deep and heavy.
  const banks = [
    { dx: -0.17, dy: 0.30, sw: 0.66, sh: 0.54, thick: 0.5, dens: 1.15, ph: fx.rand.next(), tilt: 0 },
    { dx: 0.0, dy: 0.0, sw: 1.0, sh: 0.64, thick: 0.72, dens: 1.65, ph: fx.rand.next(), tilt: 1 },
    { dx: 0.25, dy: -0.2, sw: 0.54, sh: 0.42, thick: 1.0, dens: 1.35, ph: fx.rand.next(), tilt: 0 },
  ] as const;
  for (const b of banks) {
    const seed = fx.rand.next();
    const x0 = b.dx * w;
    const y0 = cy + b.dy * th;
    const phase = fx.rand.range(0, TAU);
    fx.volume({
      name: 'cloud', material: 'smoke', fallback: cloudBank, dur: PERIOD,
      pos: (u) => [x0 + swayAmp * w * b.tilt * Math.sin(TAU * (u + b.ph)), y0 + swayAmp * 0.24 * th * Math.sin(TAU * (u + seed))],
      size: [
        (u) => b.sw * w * (1 + swayAmp * 0.5 * Math.sin(TAU * (u + b.ph + 0.1))),
        (u) => b.sh * th * (1 + swayAmp * 0.5 * Math.sin(TAU * (u + b.ph))),
      ],
      thickness: b.thick,
      density: b.dens * pulse(0, b.ph),
      turbulence: 0.55 + 0.42 * lump,
      flow: 0.24 + 0.12 * motion,
      color: 'bad', color2: 'secondary', color3: 'dark',
      glow: soft ? 0.12 : 0,
      p: {
        age: (u) => 0.15 + 0.03 * Math.sin(TAU * (u + b.ph)),
        light: (u) => -1.48 + 0.28 * Math.sin(TAU * (u + phase / TAU)),
        relief: lump * 0.9,
      },
      close: { size: snap },
    });
  }

  // ---- wisps: soft puffs born across the cloud body that roll slowly outward and sag, lumping its silhouette
  // in depth. They are seeded through the cloud box so near and far puffs drift past one another.
  fx.field({
    name: 'cloud', sprite: 'puff', rate: wisps * fx.intensity * (calm ? 0.5 : 1) * (flat ? 0.5 : 1),
    life: [2, 3],
    from: { shape: 'box', w: 1.6 * w, h: 0.46 * th, at: [0, cy] },
    from3d: { shape: 'box', w: 1.6 * w, h: 0.46 * th, d: 0.7 * w, at: [0, cy, 0] },
    speed: [0.03, 0.15] , drag: 1.1, gravity: 0.1, gravityZ: 0, dragZ: 1.1,
    size: [0.12 * w, 0.23 * w],
    sizeOver: keys([0, 0.35], [0.42, 0.92], [0.75, 1], [1, 0.42]),
    alphaOver: keys([0, 0], [0.16, 1], [0.64, 0.85], [1, 0]),
    rot: [0, TAU], spin: [-0.4, 0.4],
    flow: { strength: 0.12 * motion, scale: 0.8, scroll: 0.5, z: 0.08 * motion },
    color: ['bad', 'secondary'],
    glow: soft ? 0.16 : 0,
    close: { size: snap },
  });

  // ---- underlight: a soft crimson glow pooling under the cloud belly and the light that casts it onto the rain.
  // A hard disc in the flat themes, whose soft glow shader would read as a grey see-through patch.
  fx.shape(soft ? glow : disc, {
    name: 'underlight', dur: PERIOD, pos: [0, lowY + (soft ? 0.32 : 0.2) * th, 0.55],
    size: soft ? [w * 1.04, 0.56 * th] : [w * 0.62, 0.28 * th],
    color: 'bad', color2: 'core', glow: soft ? 0.85 : 0.35,
    alpha: (u) => (0.46 + 0.08 * Math.sin(TAU * u)) * Math.min(1.5, glowPower),
    p: soft ? { radius: 1, power: 2.2 } : { radius: 0.92, hole: -0.1 },
    close: { size: snap },
  });
  fx.light({
    name: 'underlight', dur: PERIOD, pos: [0, lowY + 0.12 * th, 0.22], radius: w * 1.25, color: 'bad',
    intensity: (u) => (0.85 + 0.15 * Math.sin(TAU * u)) * glowPower,
  });

  // ---- wetFloor: the crimson sheen and reflection of the cloud lying on the rain-soaked floor.
  fx.shape(soft ? glow : disc, {
    name: 'wetFloor', space: 'ground', pos: [0, 0, 0.02], dur: PERIOD, size: soft ? [w * 1.2, w * 0.6] : [w * 0.86, w * 0.36],
    color: 'secondary', color2: 'accent', glow: soft ? 0.55 : 0.25,
    alpha: (u) => (0.62 + 0.08 * Math.sin(TAU * (u + 0.25))) * Math.min(1.4, glowPower),
    p: soft ? { radius: 0.95, power: 1.4 } : { radius: 0.92, hole: -0.1 },
    close: { size: snap },
  });

  // ---- rain: two depths of heavy streaks pouring from the cloud belly onto the floor. Each drop is born
  // already falling at terminal speed; drag and gravity keep it falling on its slant. Deeper drops are finer,
  // slower to cross and more violet; the near drops are lit crimson and cream by the glow above.
  const nearLife = 0.5;
  const farLife = 0.75;
  const fall = Math.max(0.4, rainTop);
  const nearV = fall / nearLife;
  const farV = fall / farLife;
  const nearSpeed = nearV * Math.hypot(1, slant);
  const farSpeed = farV * Math.hypot(1, slant);
  const dir = Math.atan2(-1, slant);
  const landingX = slant * fall;
  const nearW = 0.036 * weight;
  const farW = 0.024 * weight;
  fx.field({
    name: 'rain', sprite: 'spark', rate: 235 * rain * fx.intensity * (calm ? 0.55 : 1) * (pixel ? 0.4 : flat ? 0.75 : 1),
    life: farLife,
    from: { shape: 'box', w: 1.78 * w, h: 0.24 * th, at: [0, rainTop] },
    tilt: 0, depth: 1.1 * w, dragZ: drag,
    dir, spread: 0.03, speed: [farSpeed * 0.96, farSpeed * 1.04],
    gravity: [drag * farV * slant, -drag * farV], drag,
    size: [0.78 * farW, 1.25 * farW], aspect: [0.6 * streak, 0.95 * streak], rot: 'velocity',
    sizeOver: fade(0.03, 0.09),
    color: ['secondary', 'bad', 'secondary'], alpha: 0.62, glow: soft ? 0.22 : 0.05,
    close: { size: snap },
  });
  fx.field({
    name: 'rain', sprite: 'spark', rate: 255 * rain * fx.intensity * (calm ? 0.55 : 1) * (pixel ? 0.4 : flat ? 0.75 : 1),
    life: nearLife,
    from: { shape: 'box', w: 1.84 * w, h: 0.24 * th, at: [0, rainTop] },
    tilt: 0, depth: 1.35 * w, dragZ: drag,
    dir, spread: 0.03, speed: [nearSpeed * 0.96, nearSpeed * 1.04],
    gravity: [drag * nearV * slant, -drag * nearV], drag,
    size: [0.78 * nearW, 1.3 * nearW], aspect: [0.72 * streak, 1.15 * streak], rot: 'velocity',
    sizeOver: fade(0.03, 0.08),
    color: ['core', 'accent', 'bad'], alpha: 0.8, glow: soft ? 0.4 : 0.1,
    close: { size: snap },
  });

  // ---- splash: rain striking the flooded ground. Rings of ripples open on the floor under every landing and
  // small droplets bounce back up off the wet surface, mostly crimson from the cloud's glow.
  const landW = 1.74 * w;
  const landD = 0.7 * w;
  fx.sprites({
    name: 'splash', space: 'ground', sprite: 'ring', rate: 150 * Math.min(1.5, rain) * fx.intensity * (calm ? 0.5 : 1) * (flat ? 0.6 : 1),
    life: 0.5,
    from: { shape: 'box', w: landW, h: landD, at: [landingX, 0] },
    speed: 0, drag: 0, depthOffset: 0.035,
    size: [0.13 * splash * weight, 0.21 * splash * weight],
    sizeOver: (u) => 0.35 + 1.1 * u,
    alphaOver: fade(0.05, 0.72),
    color: ['accent', 'bad'], glow: soft ? 0.55 : 0.15,
    close: { size: snap },
  });
  fx.field({
    name: 'splash', sprite: 'mote', rate: 130 * Math.min(1.5, rain) * fx.intensity * (calm ? 0.4 : 1) * (pixel ? 0.5 : flat ? 0.7 : 1),
    life: 0.5,
    from: { shape: 'box', w: landW, h: 0.2, at: [landingX, 0.04] },
    depth: landD, tilt: 0.22,
    dir: Math.PI / 2, spread: 1.25,
    speed: [1.0, 2.2], gravity: 8.8, drag: 0.4, gravityZ: 0, dragZ: 0.4,
    size: [0.03 * weight, 0.055 * weight],
    sizeOver: fade(0.06, 0.25),
    color: ['core', 'accent', 'bad'], glow: soft ? 0.6 : 0.15,
    close: { size: snap },
  });

  fx.sound('rain', { loop: true, volume: 0.66 });
}

export default defineEffect({
  id: 'weather.crimson-downpour-cloud',
  title: 'Low crimson cloud in downpour',
  category: 'weather',
  use: 'Place over open ground when a low, crimson-lit storm cloud hangs close overhead and pours a heavy downpour onto the floor.',
  find: {
    en: [
      'low crimson cloud in downpour', 'crimson storm cloud raining', 'blood-red low cloud', 'red cloud downpour',
      'red rain cloud', 'heavy rain under a red cloud', 'crimson cloudburst', 'ominous red cloud weather',
    ],
    zh: ['低垂的血红云暴雨', '红色低云下暴雨', '血云倾盆大雨', '低垂红云', '红云暴雨', '血红积雨云'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop', duration: PERIOD, release: 0.9, attack: 0,
  center: [0, 1.35], extent: 3.2, extentMax: 3.5,
  kind: 'vapour', objects: [], elemental: true,
  params: {
    width: { default: 2.05, min: 1.5, max: 2.65, about: 'Half-width of the low cloud in units.' },
    hang: { default: 1.4, min: 0.95, max: 1.95, about: 'Height of the cloud underside above the ground in units; lower means it hangs closer.' },
    tall: { default: 1, min: 0.72, max: 1.34, about: 'Thickness of the cloud body relative to its default.' },
    lump: { default: 0.85, min: 0.4, max: 1.25, about: 'Depth of the lumpy billows across the cloud.' },
    rain: { default: 1, min: 0.35, max: 1.5, about: 'How heavy the downpour falls, 1 for a steady heavy shower.' },
    slant: { default: 0.16, min: -0.22, max: 0.22, about: 'Sideways travel per unit of fall, positive to the right.' },
    streak: { default: 9, min: 5, max: 14, about: 'Length of the rain streaks relative to their thickness.' },
    glow: { default: 1, min: 0.4, max: 1.5, about: 'Strength of the crimson glow under the cloud and on the wet floor.' },
    splash: { default: 1, min: 0.5, max: 1.45, about: 'Size of the ripples where drops strike the ground.' },
    wisps: { default: 28, min: 12, max: 48, about: 'Puffs of vapour rolling off the cloud body each second.' },
  },
  variants: {
    crimsonStorm: {
      about: 'A fierce blood-red cloud under a slanting, wind-driven downpour that floods the floor.',
      colors: ['#ff3b4a', '#5a1026', '#ff8a6a', '#ffe4dc'],
      speed: 1.1,
      params: { width: 2.35, rain: 1.4, slant: 0.22, streak: 12, glow: 1.25, splash: 1.25 },
    },
    bloodDusk: {
      about: 'A very low, heavy dark-crimson bank drifting over a thin slow rain at dusk.',
      colors: ['#c91f3a', '#2b0a1e', '#ff5e4a', '#ffd0c8'],
      speed: 0.82,
      params: { width: 2.4, hang: 1.0, tall: 1.18, rain: 0.55, glow: 0.62, slant: -0.16, wisps: 40, streak: 7 },
    },
    coldFront: {
      about: 'A high, thin cold-blue cloud over steady vertical rain and small crisp ripples.',
      colors: ['#6f8cff', '#1a2150', '#9fc2ff', '#eef4ff'],
      speed: 0.9,
      params: { width: 1.65, hang: 1.85, tall: 0.8, rain: 0.85, streak: 6.5, glow: 0.5, splash: 0.8, slant: 0 },
    },
    cloudburst: {
      about: 'A broad low cloud unloading a torrential vertical sheet of rain with large floor ripples.',
      speed: 1.18,
      params: { width: 2.2, hang: 1.3, rain: 1.5, streak: 13, glow: 1.35, splash: 1.45, slant: 0, wisps: 44 },
    },
  },
  build(fx) { downpour(fx, false); },
  reduced(fx) { downpour(fx, true); },
});
