import { clamp01, defineEffect, ease, fall, ramp, TAU } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';

type Knob = 'size' | 'splinters' | 'reach' | 'loft' | 'chips' | 'dust' | 'burstAt' | 'ringReach';

/** The crown band as one revolved solid: [radius, height] bottom to top in local units (0.42 tall). */
const BAND_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.38, 0], [0.44, 0.05], [0.45, 0.24], [0.4, 0.3], [0, 0.3],
];
const BAND = { kind: 'lathe' as const, profile: BAND_PROFILE, segments: 16 };

/**
 * A gold crown stands upright on the floor, trembles and cracks apart into a burst of black splinters that
 * erupt upward through space. The crown is a lathe-turned band with a ring of cone points, the large
 * splinters are thick tumbling solids (mesh shards) with a lit rim, the fine splinters are a spatial cone
 * field, and the shadow and shock ring lie on the floor. The flat 2D view is the same action projected on.
 */
export default defineEffect({
  id: 'destruction.crown-splinter-burst',
  title: 'Crown bursting into black splinters',
  category: 'destruction',
  use: 'Play where a crown stands on the ground or a plinth when a spell or blow makes it shake apart and erupt upward into black splinters.',
  find: {
    en: ['crown exploding into black splinters', 'crown shattering into splinters', 'black splinter crown burst', 'crown breaking apart', 'dark splinter explosion'],
    zh: ['王冠炸成黑色碎片', '王冠爆裂成黑刺', '黑色王冠炸裂', '王冠碎裂飞散'],
  },
  events: ['break.glass', 'hit.heavy', 'explode.small'],
  timing: 'once',
  duration: 1.7,
  center: [0, 1.05],
  extent: 2.15,
  extentMax: 3,
  kind: 'debris',
  objects: ['crown'],
  elemental: true,
  params: {
    size: { default: 0.9, min: 0.68, max: 1.1, about: 'Height of the crown in effect units; its width follows.' },
    splinters: { default: 26, min: 12, max: 40, about: 'Number of large solid splinters thrown from the crown.' },
    reach: { default: 1.15, min: 0.7, max: 1.8, about: 'How fast the splinters fly outward and how far the fine chips scatter.' },
    loft: { default: 4.2, min: 3, max: 5, about: 'Upward kick of the splinters before they fall back.' },
    chips: { default: 280, min: 120, max: 600, about: 'Number of fine splinters sprayed up from the crown.' },
    dust: { default: 1, min: 0.4, max: 1.6, about: 'Amount and size of the black ash cloud.' },
    burstAt: { default: 0.28, min: 0.16, max: 0.44, about: 'Seconds the crown trembles before it bursts.' },
    ringReach: { default: 1.15, min: 0.75, max: 1.75, about: 'How far the floor shock ring spreads.' },
  },
  variants: {
    obsidian: {
      about: 'A heavy black crown cracks and erupts into a dense storm of large dark splinters with a broad ash ring.',
      colors: ['#1d1b26', '#4a4759', '#ffd45e', '#fff3d0'],
      params: { size: 1, splinters: 38, reach: 1.35, loft: 4.8, chips: 520, dust: 1.3, burstAt: 0.26, ringReach: 1.45 },
    },
    goldenGlitter: {
      about: 'A bright golden crown bursts into a fine glittering shower of small splinters and a wide warm dust cloud.',
      colors: ['#ffcf4a', '#ff8a2e', '#fff2b0', '#fffbe8'],
      params: { size: 1.05, splinters: 16, reach: 1.05, loft: 4.4, chips: 580, dust: 1.6, burstAt: 0.34, ringReach: 1.6 },
    },
    quickCrack: {
      about: 'A small low crown splits almost at once, throwing fewer, lower splinters in a tight ring.',
      params: { size: 0.72, splinters: 18, reach: 0.95, loft: 3.2, chips: 200, dust: 0.55, burstAt: 0.18, ringReach: 0.9 },
    },
  },
  build(fx) {
    const { size: H, splinters, reach, loft, chips, dust, burstAt, ringReach } = fx.p as Record<Knob, number>;
    const calm = fx.reduced;
    const fly = calm ? 0.58 : 1;
    const spinK = calm ? 0.35 : 1;
    const tremble = calm ? 0.2 : 1;
    const k = Math.sqrt(fx.intensity);
    const end = fx.duration;
    const turn = fx.rand.next() * TAU;
    const phase = fx.rand.range(0, TAU);
    const bandR = H * 0.46;
    const bandH = H * 0.3;
    const spikeR = H * 0.27;
    const spikeH = H * 0.78;
    const burstDur = 0.1;
    const crownDur = burstAt + burstDur;
    const flyDur = 1.08;
    const shardSize = H * 0.27;

    const crownRecol = fx.recoloured('crown');
    const splRecol = fx.recoloured('splinters');
    const chipRecol = fx.recoloured('chips');
    const dustRecol = fx.recoloured('dust');

    // Floor contact shadow under the standing crown; it lightens and fades as the crown bursts.
    fx.shape(disc, {
      name: 'shadow', space: 'ground', dur: end, pos: [0, 0],
      size: [bandR * 1.5, bandR * 0.78],
      color: 'secondary', color2: 'secondary', glow: 0,
      alpha: u => {
        const t = u * end;
        const rest = t < burstAt ? 1 : Math.max(0, 1 - (t - burstAt) / 0.55);
        return (0.24 + 0.09 * rest) * rest;
      },
      p: { hole: -0.1, radius: 0.84, bloom: 0.38 },
    });

    // Black shock ring racing outward over the floor as the crown gives way.
    fx.shape(ring, {
      name: 'ring', space: 'ground', at: burstAt + 0.02, dur: 0.62,
      pos: [0, 0], size: [ringReach * 1.05 * k, ringReach * 0.52 * k],
      color: 'accent', color2: 'secondary', glow: 0.3,
      alpha: fall(0.12, ease.out),
      p: { radius: ramp(0.2, 0.94, ease.outCubic), width: ramp(0.3, 0.05, ease.out), bloom: 0.7 },
    });

    // Crown tremble: grows toward the burst, then stops; the band swells as it erodes away.
    const q = (u: number): number => clamp01((u * crownDur) / burstAt);
    const wob = (u: number, freq: number, peak: number): number => {
      const t = u * crownDur;
      return t >= burstAt ? 0 : peak * tremble * q(u) * q(u) * Math.sin(t * freq + phase);
    };
    const swell = (u: number): number => {
      const t = u * crownDur;
      return 1 + 0.14 * clamp01((t - burstAt) / burstDur) + wob(u, 29, 0.035);
    };
    const erode = (u: number): number => clamp01((u * crownDur - burstAt) / (burstDur * 0.85));

    // The crown band: one lathe-turned solid standing on the floor.
    fx.mesh({
      name: 'crown', geometry: BAND, dur: crownDur,
      rot: u => turn + wob(u, 34, 0.1),
      tilt: u => wob(u, 47, 0.035),
      size: u => H * swell(u),
      erode, color: crownRecol ? 'primary' : 'gold', color2: 'secondary', color3: 'core',
      rim: 0.55, emissive: 0.18, fallback: 'none',
    });
    // Five cone points around the band top make the crown silhouette.
    fx.mesh({
      name: 'crown', geometry: 'spikes', count: 5, dur: crownDur,
      pos: [0, 0, bandH], radius: spikeR,
      rot: u => turn + wob(u, 34, 0.1),
      tilt: u => wob(u, 47, 0.03),
      size: u => spikeH * swell(u),
      variation: 0.03,
      erode, color: crownRecol ? 'primary' : 'gold', color2: 'secondary', color3: 'core',
      rim: 0.6, emissive: 0.2, fallback: 'none',
    });

    // The hot burst at the crown's middle as it blows open.
    fx.shape(burst, {
      name: 'flash', at: burstAt - 0.02, dur: 0.16,
      pos: [0, H * 0.62], rot: turn,
      size: ramp(H * 0.5 * k, H * 1.05 * k, ease.outCubic),
      color: 'core', color2: 'gold', glow: 0.85,
      alpha: fall(0.05, ease.out),
      p: { spikes: 10, sharp: 2.8, inner: 0.06, jitter: 0.45 },
    });

    // Large black splinters: thick tumbling solids launched upward and outward from the crown.
    fx.mesh({
      name: 'splinters', geometry: 'shards', at: burstAt, dur: flyDur,
      pos: [0, 0, H * 0.42], radius: H * 0.32,
      count: Math.max(6, Math.round(splinters * fx.intensity)),
      rot: turn, speed: reach * 1.05 * fly, lift: loft * fly, gravity: 6, drag: 0.9,
      spin: 9 * spinK, variation: 0.3,
      size: u => shardSize * (u < 0.74 ? 1 : Math.max(0, 1 - (u - 0.74) / 0.26) ** 2),
      color: splRecol ? 'secondary' : 'dark',
      color2: splRecol ? 'primary' : 'ink',
      color3: splRecol ? 'core' : 'gold',
      rim: 0.62, emissive: 0.14, fallback: 'none',
    });

    // Fine splinters: a spatial cone of chips erupting upward from the crown.
    fx.field({
      name: 'chips', at: burstAt, sprite: 'shard',
      count: Math.max(20, Math.round(chips * fx.intensity)),
      life: [0.36, 0.92],
      from3d: { shape: 'cone', at: [0, H * 0.22, 0], r: H * 0.42, h: H * 0.82 },
      speed: [reach * 0.7 * fly, reach * 2.35 * fly],
      gravity: 5.2, drag: 1.25,
      size: [H * 0.04, H * 0.095], aspect: [1.25, 2.4],
      spin: [-13 * spinK, 13 * spinK],
      sizeOver: fall(0.45, ease.in), alphaOver: fall(0.6),
      color: chipRecol ? ['core', 'accent', 'primary', 'secondary'] : ['core', 'gold', 'dark', 'dark', 'dark'],
      glow: 0.24,
    });

    // Dark ash puffs billowing up around the burst through space.
    fx.field({
      name: 'dust', at: burstAt + 0.01, sprite: 'puff',
      count: Math.max(6, Math.round(16 * dust * fx.intensity)),
      life: [0.4, 0.8],
      from3d: { shape: 'cone', at: [0, H * 0.06, 0], r: H * 0.72, h: H * 0.42 },
      speed: [0.24 * fly, 0.9 * fly], gravity: -0.22, drag: 2.3,
      size: [H * 0.12 * dust, H * 0.27 * dust],
      sizeOver: ramp(0.6, 1.2, ease.outCubic), alphaOver: fall(0.15, ease.out),
      color: dustRecol ? ['secondary', 'accent'] : ['dark', 'dark'],
      glow: 0.06,
      flow: { strength: 0.16, z: 0.08, scale: 0.6 },
    });

    fx.feel({ at: burstAt, shake: calm ? 0.04 : 0.15, zoom: calm ? 0 : 0.05 });
    fx.sound('heavy', { at: burstAt, pitch: 1.12, volume: 0.55 });
    fx.sound('pop', { at: burstAt + 0.03, pitch: 1.55, volume: 0.35 });
    fx.sound('hit', { at: burstAt + 0.06, pitch: 0.82, volume: 0.3 });
    fx.signal('burst', burstAt);
  },
});
