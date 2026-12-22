import { defineEffect, keys } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'water.copper-rim-overflow',
  title: 'Water streaming over copper rims',
  category: 'water',
  use: 'Place at the mouth of an overflowing copper vessel and stop when the water level drops below the lip.',
  find: {
    en: ['water streams off copper rims', 'overflowing copper basin', 'rivulets pouring over a rolled metal lip', 'fountain rim runoff'],
    zh: ['水从铜盆边缘流下', '铜缸溢水', '水流漫过金属卷边', '喷泉边缘流水'],
  },
  events: ['water.splash'], timing: 'loop', duration: 2, attack: 0.14, release: 0.48,
  extent: 2.85, extentMax: 3.85, center: [0, -0.94],
  kind: 'liquid', objects: ['rims'], elemental: true,
  params: {
    radius: { default: 1.32, min: 0.92, max: 1.65, about: 'Outside radius of the rolled vessel mouth.' },
    collar: { default: 0.19, min: 0.09, max: 0.32, about: 'Distance between the upper roll and the lower bead.' },
    streams: { default: 4, min: 2, max: 6, about: 'Number of separate rivulets crossing the near lip.' },
    width: { default: 0.08, min: 0.055, max: 0.115, about: 'Half width of each strand at the crest.' },
    reach: { default: 0.62, min: 0.28, max: 0.94, about: 'Outward reach of a strand over its full flight.' },
    fall: { default: 4.3, min: 2.5, max: 5.5, about: 'Strength of the downward pull along the stream.' },
    spray: { default: 8, min: 3, max: 15, about: 'Loose droplets per second breaking away from each stream.' },
  },
  variants: {
    trickle: { about: 'Two narrow threads drain slowly over a small rim.', params: { streams: 2, width: 0.055, reach: 0.3, spray: 3, radius: 1.05 }, speed: 0.77 },
    cascade: { about: 'A full fountain pours six heavy streams out over a broad lip.', params: { streams: 6, radius: 1.6, width: 0.105, reach: 0.9, spray: 13 } },
    patina: { about: 'Three short rivulets spill over a thick collar of weathered green copper.', params: { streams: 3, fall: 2.6, collar: 0.32 }, parts: { rims: { colors: ['#468978', '#234747', '#e6ac75'] } } },
    glowingWater: {
      about: 'Bright luminous cyan water pours in heavy glowing streams over the copper rim.',
      colors: ['#5ff8f0', '#20a8ff', '#b8fbff'],
      glow: 1.2, intensity: 1.2,
      params: { streams: 6, width: 0.1, reach: 0.88, fall: 4.7, spray: 14, radius: 1.22 },
      parts: {
        streams: { glow: 1.2 }, beads: { glow: 1.3 },
        ripples: { glow: 1.2 },
        surface: { glow: 1, colors: ['#28e2ff', '#0a7cff', '#d8ffff'] },
        rims: { glow: 0.6, colors: ['#c97b3f', '#6a3518', '#ffe0a8'] },
      },
    },
  },
  build(fx) {
    const { radius, collar, streams, width, reach, fall, spray } = fx.p as Record<
      'radius' | 'collar' | 'streams' | 'width' | 'reach' | 'fall' | 'spray', number>;
    const calm = fx.reduced;
    const n = Math.round(streams);
    const close = { size: keys([0, 1], [0.27, 1], [0.8, 0]) };
    const metal = fx.recoloured('rims') ? 'primary' : 'gold';
    const flat = fx.look.solid > 0;
    const water = fx.recoloured('streams') || flat ? 'accent' : 'primary';
    const shade = flat ? 'accent' : 'secondary';
    const reflection = flat ? 'secondary' : 'accent';
    const poolColor = fx.recoloured('surface') ? 'secondary' : flat ? 'accent' : 'primary';
    const pool = [radius * 1.04, radius * 0.55] as const;
    fx.shape(disc, { name: 'surface', space: 'ground', size: pool, close,
      color: poolColor, color2: fx.recoloured('surface') ? 'secondary' : shade, color3: poolColor, p: { radius: 0.91, hole: -0.1, bloom: 0 } });
    for (const offset of [0, 0.5]) {
      const phase = (u: number) => (u + offset) % 1;
      fx.shape(ring, { name: 'ripples', space: 'ground', size: pool, close,
        color: offset ? 'core' : reflection, color2: reflection, p: { radius: u => 0.14 + (calm ? 0.34 : 0.65) * phase(u),
          width: u => 0.115 * Math.sin(Math.PI * phase(u)), bloom: 0 } });
    }
    // Two rolled edges, set back underneath so that the upper lip overhangs the neck.
    for (const lower of [true, false]) {
      const r = radius * (lower ? 0.94 : 1);
      const height = lower ? -collar : 0;
      fx.mesh({ name: 'rims', geometry: 'ring3', pos: [0, 0, height], size: r, close,
        color: metal, color2: lower ? 'secondary' : 'bad', color3: 'core', rim: lower ? 0.1 : 0.42, emissive: 0,
        fallback: { shape: ring, spec: { size: [r * 1.1, r * 0.59], pos: [0, height * 0.866],
          color: lower ? 'secondary' : metal, p: { width: 0.2, radius: 0.81, bloom: 0 }, close } } });
    }

    const drain = { size: keys([0, 1], [0.36, 0]) };
    for (let i = 0; i < n; i++) {
      const a = (2 * i / (n - 1) - 1) * 1.12 + fx.rand.range(-0.085, 0.085);
      const side = Math.sin(a), front = Math.cos(a);
      const x = 0.93 * radius * side, depth = 0.93 * radius * front;
      const y = -0.5 * depth + 0.045 * radius;
      const w = width * fx.rand.range(0.78, 1.24) * Math.pow(fx.intensity, 0.18);
      // Three flights per period keep the contour coherent even under elemental lift.
      const life = 2 / 3;
      const flow = reach * fx.rand.range(0.83, 1.1) * (calm ? 0.6 : 1) / life;
      const g = fall * (calm ? 0.63 : 1) / (life * life);
      // Match the flat host's 30 degree view of the torus; in space the source sits on the roll itself.
      const from = { shape: 'disc', at: [x, y], r: w * 0.25 } as const;
      const flight = { from3d: { shape: 'sphere', at: [x, 0.045 * radius, depth], r: w * 0.25 },
        tilt: Math.asin(front * 0.88) } as const;
      const dir = Math.atan2(-0.32 * front, side);
      const breakAt = fx.rand.range(0.68, 0.98);
      fx.sprites({ name: 'streams', sprite: 'streak', rate: 48 * fx.intensity, life: [0.8 * life, life],
        from, flight, dir, speed: [flow * 0.93, flow], spread: 0.07, gravity: g,
        size: [w, w * 1.2], sizeOver: keys([0, 0.72], [0.14, 1.18], [breakAt * 0.79, 0.88], [breakAt, 0]),
        rot: 'velocity', aspect: [1.8, 2.5], velocityStretch: { amount: 0.21, max: 1.9 },
        color: [water, water, water, shade], glow: 0.06, close: drain });
      fx.sprites({ name: 'beads', sprite: 'drop', rate: spray * fx.intensity, life: [0.59 * life, life],
        from, flight, dir, speed: [flow * 0.36, flow * 1.84], spread: calm ? 0.17 : 0.76, gravity: g,
        size: [w * 0.64, w * 1.12], sizeOver: keys([0, 0], [0.28, 0.75], [0.72, 1], [1, 0]),
        rot: 'velocity', aspect: [1.15, 1.8], color: [water, 'core', water], glow: 0.24, close: drain });
    }
    fx.sound('water', { loop: true, volume: 0.28, pitch: 1.14 });
  },
});
