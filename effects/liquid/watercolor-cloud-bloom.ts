import { clamp01, defineEffect, ease, fade, keys, ramp, type Fx } from '../../core/index.ts';
import { cloudBloom, watercolorBloom } from '../../shapes/watercolor-cloud-bloom.ts';

type Param = 'spread' | 'cloudSize' | 'rise' | 'puffs' | 'curl' | 'bleed' | 'drift' | 'pigment';

function bloom(fx: Fx<Param>): void {
  const { spread, cloudSize, rise, puffs, curl, bleed, drift, pigment } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;
  const phase = fx.rand.range(0, 9);
  const tilt = fx.rand.range(-0.35, 0.35);

  // Two overlapping pools of wet pigment bloom across the paper on the floor.
  const wash = 1.45 * spread * k;
  const pools = [
    { x: 0, y: 0, scale: 1, at: 0, color: 'primary', color2: 'secondary', color3: 'primary', ph: phase, wet: 1, reach: 1 },
    { x: 0.36, y: -0.22, scale: 0.74, at: 0.18, color: 'primary', color2: 'secondary', color3: 'accent', ph: phase + 3.1, wet: 0.8, reach: 0.94 },
  ] as const;
  for (const p of pools) {
    fx.shape(watercolorBloom, {
      name: 'wash',
      space: 'ground',
      at: p.at,
      dur: fx.duration - p.at,
      pos: [p.x * wash, p.y * wash, 0],
      size: p.scale * wash,
      color: p.color,
      color2: p.color2,
      color3: p.color3,
      glow: 0.12,
      alpha: keys([0, 0.72], [0.16, 1], [0.62, 0.86], [0.88, 0]),
      p: {
        phase: p.ph,
        reach: u => (calm ? 0.72 : 0.12 + 0.86 * ease.outCubic(clamp01(u / 0.82))) * p.reach,
        wet: 0.6 + 0.55 * bleed * p.wet,
        soak: pigment * (0.62 + 0.38 * k),
        lobes: clamp01(0.15 + bleed * 0.8),
      },
    });
  }

  // Three soft cloud volumes at different depths bloom up out of the wet paper.
  const R = cloudSize * k;
  const lift = rise * k;
  const env = keys([0, 0], [0.14, 1], [0.58, 1], [0.9, 0]);
  const grow = (u: number) => 0.28 + 0.78 * ease.outCubic(clamp01(u / 0.8));
  const liftAt = (u: number) => ease.outCubic(clamp01(u / 0.86));
  const cloudDefs = [
    { at: 0.04, bx: 0.14, bd: 0.34, y0: 0.78, ly: 0.9, z: 0.04, w: 1.04, h: 0.86, thick: 0.84, ph: phase + 1.3, light: 0.72 + tilt, color: 'core', color2: 'accent', color3: 'secondary' },
    { at: 0.2, bx: -0.78, bd: 0.42, y0: 0.86, ly: 0.64, z: -0.48, w: 0.8, h: 0.68, thick: 0.94, ph: phase + 4.1, light: 0.9 + tilt, color: 'core', color2: 'accent', color3: 'secondary' },
    { at: 0.34, bx: 0.86, bd: 0.54, y0: 0.78, ly: 0.56, z: 0.5, w: 0.72, h: 0.62, thick: 0.98, ph: phase + 6.8, light: 0.66 + tilt, color: 'core', color2: 'accent', color3: 'secondary' },
  ] as const;
  for (const c of cloudDefs) {
    const x = (c.bx + drift * c.bd * (calm ? 0.25 : 1)) * R;
    fx.volume({
      name: 'clouds',
      material: 'water',
      fallback: cloudBloom,
      at: c.at,
      dur: fx.duration - c.at,
      pos: u => [x, R * c.y0 + lift * c.ly * (calm ? 0.5 : 1) * liftAt(u), c.z * R],
      size: [u => R * c.w * grow(u), u => R * c.h * grow(u)],
      thickness: c.thick,
      density: keys([0, 1], [0.995, 1], [1, 0]),
      turbulence: 1.1,
      flow: 0.42 + 0.22 * curl,
      color: c.color,
      color2: c.color2,
      color3: c.color3,
      glow: 0.18,
      alpha: env,
      p: {
        age: u => 0.1 + 0.86 * clamp01(u / 0.95),
        light: c.light,
        phase: c.ph,
        relief: 1,
        lobes: 0.35 + 0.45 * bleed,
        rim: 0.35 + 0.45 * bleed,
      },
    });
  }

  // Two pigment streamers spiral up from the wash and melt into the cloud bank.
  const wisps = [
    { sign: -1, at: 0.12, x0: -0.16, color: ['secondary', 'primary', 'accent'] as const, width: 0.13 },
    { sign: 1, at: 0.22, x0: 0.2, color: ['secondary', 'primary', 'accent'] as const, width: 0.12 },
  ];
  for (const w of wisps) {
    const width = w.width * spread * k;
    fx.ribbon({
      name: 'wisps',
      at: w.at,
      dur: fx.duration - w.at,
      head: ramp(0.04, 1, ease.outCubic),
      tail: keys([0, 0], [0.5, 0], [0.96, 1]),
      width: u => width * Math.sin(Math.PI * clamp01(u)) ** 0.8,
      taper: s => 0.3 + 0.7 * Math.sin(Math.PI * s),
      color: w.color,
      alpha: keys([0, 1], [0.6, 1], [0.92, 0]),
      glow: 0.05,
      path: (s, u) => {
        const liftU = calm ? 0.55 : ease.outCubic(clamp01(u / 0.82));
        const spiral = calm ? 0.2 : 2.4 * curl * s;
        const r = (0.14 + 0.62 * s * spread) * k;
        const a = w.sign * (spiral + 0.9 * s) + phase;
        const x = w.x0 * R + Math.cos(a) * r + (calm ? 0 : drift * 0.3 * R * s);
        const z = Math.sin(a) * r * 0.9;
        const y = 0.06 * k + s * (0.85 + 0.72 * rise) * k * liftU;
        return [x, y, z] as const;
      },
    });
  }

  // Loose mist puffs lift off over the wash and drift through the air.
  fx.field({
    name: 'puffs',
    sprite: 'puff',
    count: Math.max(4, Math.round(puffs * fx.intensity)),
    at: 0.06,
    emit: 0.36,
    life: [1.0, 1.85],
    from3d: { shape: 'sphere', at: [0, 0.42 * k, 0], r: 0.42 * spread * k },
    speed: [(calm ? 0.1 : 0.2) * k, (calm ? 0.5 : 0.95) * k],
    gravity: calm ? -0.26 : -0.42,
    drag: 1.15,
    flow: { strength: 0.22 * curl, scale: 0.85, scroll: 0.7, z: 0.16 * curl },
    size: [0.13 * k, 0.28 * k],
    sizeOver: u => 0.5 + 0.8 * ease.outCubic(u),
    alphaOver: fade(0.16, 0.5),
    color: ['primary', 'secondary'],
    glow: 0.12,
  });

  // Small pigment droplets splash out of the wet wash and fall back onto the paper.
  fx.field({
    name: 'droplets',
    sprite: 'drop',
    count: Math.max(3, Math.round(puffs * 0.7 * fx.intensity)),
    emit: 0.22,
    life: [0.35, 0.8],
    from3d: { shape: 'sphere', at: [0, 0.32 * k, 0], r: 0.22 * spread * k },
    speed: [(calm ? 0.4 : 0.6) * k, (calm ? 1.1 : 1.8) * k],
    gravity: 1.2,
    drag: 2.4,
    size: [0.032 * k, 0.07 * k],
    sizeOver: fade(0.5, 0.45),
    alphaOver: fade(0.06, 0.4),
    color: ['core', 'primary', 'secondary'],
    glow: 0.22,
  });

  fx.sound('water', { at: 0.05, volume: 0.45, pitch: 0.92 });
  fx.sound('whoosh', { at: 0.55, volume: 0.28, pitch: 0.72 });
}

export default defineEffect<Param>({
  id: 'liquid.watercolor-cloud-bloom',
  title: 'Watercolor cloud bloom',
  category: 'liquid',
  use: 'Play over a painted surface when blue watercolor should bloom across the paper and lift into soft clouds.',
  find: {
    en: ['blue watercolor bleeding into clouds', 'watercolor cloud bloom', 'watercolor wash lifting into cloud', 'paint bleed becomes clouds', 'watercolour pigment cloud'],
    zh: ['蓝色水彩晕染成云', '水彩渗开成云', '蓝色水彩晕染', '水彩云团绽放'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2.8,
  extent: 2.0,
  extentMax: 2.9,
  center: [0, 0.62],
  kind: 'vapour',
  objects: [],
  params: {
    spread: { default: 1, min: 0.7, max: 1.4, about: 'Reach of the watercolor wash across the paper.' },
    cloudSize: { default: 1, min: 0.65, max: 1.5, about: 'Size of each soft cloud form that blooms up.' },
    rise: { default: 1, min: 0.55, max: 1.7, about: 'How high the clouds lift off the wash.' },
    puffs: { default: 56, min: 16, max: 120, about: 'How many loose mist puffs and droplets lift off.' },
    curl: { default: 1, min: 0.3, max: 1.8, about: 'Curl of the drifting mist and pigment streamers.' },
    bleed: { default: 0.6, min: 0.25, max: 1.1, about: 'How irregular the wet edge of the wash is.' },
    drift: { default: 0.22, min: -0.5, max: 0.75, about: 'Sideways drift of the cloud bank as it lifts.' },
    pigment: { default: 1, min: 0.5, max: 1.5, about: 'Depth of the blue pigment pooled in the wash.' },
  },
  variants: {
    deepWash: { about: 'A heavy indigo wash pools deep and slow under dense low clouds.', colors: ['#1f4ea3', '#12306f', '#7fb6ec', '#e7f3ff'], speed: 0.82, params: { bleed: 0.95, pigment: 1.45, spread: 1.15, rise: 0.85 } },
    cloudBurst: { about: 'A quick, wide cloud bank billows high above a broad pale stain.', speed: 1.15, params: { rise: 1.55, cloudSize: 1.35, puffs: 98, curl: 1.5, spread: 0.85 } },
    paleMist: { about: 'A thin, feathery wash lifts into tall, pale airy clouds.', colors: ['#8fc6ef', '#4f8ec9', '#cfeaff', '#f2fbff'], params: { cloudSize: 1.4, pigment: 0.55, bleed: 0.3, puffs: 40, rise: 1.3 } },
    windDrift: { about: 'A narrow stain rolls into wind-blown clouds that lean far to one side.', params: { drift: 0.75, spread: 0.8, curl: 1.2, cloudSize: 0.9 } },
  },
  build(fx) { bloom(fx); },
  reduced(fx) { bloom(fx); },
});
