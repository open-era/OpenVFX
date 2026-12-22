import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';

type Params = 'radius' | 'height' | 'stakes' | 'stakeHeight' | 'rise' | 'meridians' | 'sparks' | 'width';

// Whole run in seconds. The dome and its stakes sink away before the last frame so nothing lingers.
const D = 2.8;
const START = 0.12; // the dome starts lifting out of the ground
const SINK_AT = D - 0.44; // dome and stakes start sinking back
const SINK_SPAN = 0.39; // and reach the floor before the effect ends
const CLIMB = 0.9; // seconds a spark trail takes from a stake top to the crown
const TRAIL = 0.5; // share of the climbed meridian kept as the bright tail
const DOME = 0.82; // dome footprint radius as a share of the stake ring radius

const STAKE_PROFILE: readonly Vec2[] = [[0.19, 0], [0.14, 0.66], [0, 1]];

export default defineEffect({
  id: 'earth.stake-dome-rise',
  title: 'Stake dome rise',
  category: 'earth',
  use: 'Play on open ground when gray sparks climb planted stakes and a stone dome rises out of their ring to seal the circle.',
  find: {
    en: ['gray dome rising from stakes', 'stakes ring dome rising', 'sparks trace dome from stakes', 'stone dome rising from planted stakes', 'dome grows from posts in a circle'],
    zh: ['灰色穹顶从木桩中升起', '木桩围成圆环升起穹顶', '火花沿木桩勾勒穹顶', '石质圆顶从桩环长出'],
  },
  events: ['spell.cast', 'shield.hit'],
  timing: 'once',
  duration: D,
  extent: 2.3,
  extentMax: 2.9,
  center: [0, 0.2],
  kind: 'growth',
  objects: ['stakes'],
  params: {
    radius: { default: 1.7, min: 1.15, max: 2.25, about: 'Radius of the ring of stakes and the dome footprint in units.' },
    height: { default: 0.72, min: 0.5, max: 1, about: 'Height of the dome crown as a fraction of its radius.' },
    stakes: { default: 8, min: 5, max: 12, about: 'Number of stakes planted around the ring.' },
    stakeHeight: { default: 0.48, min: 0.32, max: 0.66, about: 'Height of each planted stake in units.' },
    rise: { default: 0.85, min: 0.55, max: 1.35, about: 'Seconds the dome takes to rise to its full height.' },
    meridians: { default: 7, min: 4, max: 9, about: 'Number of spark trails climbing the dome from the stakes.' },
    sparks: { default: 60, min: 18, max: 96, about: 'Loose sparks shed around the base ring.' },
    width: { default: 0.12, min: 0.075, max: 0.17, about: 'Thickness of a climbing spark trail in units.' },
  },
  variants: {
    ash: { about: 'A muted gray dome rises under a heavier drift of gray sparks.', colors: ['#a9a9a9', '#5e5e5e', '#d9d9d9', '#f4f4f4'], params: { sparks: 78, width: 0.14, rise: 1.05 } },
    quick: { about: 'A small, tight dome snaps up quickly from a handful of stakes.', speed: 1.25, params: { radius: 1.35, rise: 0.55, meridians: 5, stakes: 6, stakeHeight: 0.34 } },
    great: { about: 'A broad, tall dome covers a wide ring of many stakes.', params: { radius: 2.2, height: 0.95, stakes: 11, meridians: 9, rise: 1.15, sparks: 84, width: 0.15 } },
    bare: { about: 'Only the rising dome and its climbing spark trails, with the stakes hidden.', params: { radius: 1.5, height: 0.6, meridians: 6 }, parts: { stakes: { off: true } } },
  },
  build(fx) {
    const { radius, height, stakes, stakeHeight, rise, meridians, sparks, width } = fx.p as Record<Params, number>;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const H = height;
    const sh = stakeHeight * k;
    const Rs = R * DOME;
    const crest = Rs * H;
    const stakeN = Math.max(3, Math.round(stakes));
    const n = Math.max(2, Math.round(meridians));
    const turn = fx.rand.angle();

    const grew = (t: number): number => ease.outCubic(clamp01((t - START) / Math.max(0.05, rise)));
    const sink = (t: number): number => 1 - ease.in(clamp01((t - SINK_AT) / SINK_SPAN));
    const seal = START + rise;
    const ringEnd = D - 0.05;
    const ringDur = ringEnd - 0.06;
    const ringT = (u: number): number => 0.06 + u * ringDur;

    // 1. Stakes: short pointed posts planted in a ring on the floor.
    fx.mesh({
      name: 'stakes',
      geometry: { kind: 'lathe', profile: STAKE_PROFILE, segments: 8 },
      count: stakeN, radius: R, variation: 0.16, rot: turn,
      size: (u) => { const t = u * D; return sh * ease.outCubic(clamp01(t / 0.16)) * sink(t); },
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.08,
      fallback: 'none',
    });

    // 2. Dome: a solid hemisphere rising out of the ring of stakes.
    const domeProfile: Vec2[] = [];
    const bands = 5;
    for (let i = 0; i <= bands; i += 1) {
      const a = (i / bands) * Math.PI * 0.5;
      domeProfile.push(i === bands ? [0, H] : [Math.cos(a), H * Math.sin(a)]);
    }
    fx.mesh({
      name: 'dome',
      geometry: { kind: 'lathe', profile: domeProfile, segments: 20 },
      count: 1, rot: turn, variation: 0,
      size: (u) => { const t = u * D; return Rs * grew(t) * sink(t); },
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.55, emissive: 0.06,
      fallback: 'none',
    });

    // 3. Spark trails: each climbs from a stake top over the dome surface to the crown.
    const stroke = width * k * (flat ? 1.25 : 1);
    const traceBase = 0.16 + rise * 0.42;
    const traceDur = CLIMB * (1 + TRAIL);
    const traceEnd = SINK_AT - 0.08;
    const stagger = Math.max(0.012, (traceEnd - traceBase - traceDur) / Math.max(1, n - 1));
    const headShare = 1 / (1 + TRAIL);
    const tailShare = TRAIL / (1 + TRAIL);
    const beta0 = Math.asin(Math.min(0.8, clamp01(sh / Math.max(0.05, crest))));
    for (let i = 0; i < n; i += 1) {
      const theta = turn + TAU * (i + fx.rand.range(-0.1, 0.1)) / n;
      const cs = Math.cos(theta);
      const sn = Math.sin(theta);
      const at = traceBase + i * stagger;
      const path = (s: number, u: number): Vec3 => {
        const g = Math.max(0.15, grew(at + u * traceDur));
        const beta = beta0 + (Math.PI * 0.5 - beta0) * s;
        const b = (1 - s) ** 4;
        const rad = Rs * 1.02 * Math.cos(beta) * g * (1 - b) + R * b;
        const y = crest * Math.sin(beta) * g * (1 - b) + sh * b;
        return [rad * cs, y, -rad * sn];
      };
      fx.ribbon({
        name: 'traces', at, dur: traceDur, segments: 18, path,
        head: (u) => ease.outCubic(clamp01(u / headShare)),
        tail: (u) => ease.outCubic(clamp01((u - tailShare) / headShare)),
        width: (u) => stroke * (1 - ease.in(clamp01((u - 0.9) / 0.1))),
        taper: (s) => 0.3 + 0.7 * s,
        color: ['accent', 'core', 'core'],
        glow: soft ? 1 : 0.22,
      });
    }

    // 4. Contact ring: spreads on the floor as the dome lifts, then sinks with it.
    const ringQuad = (R * 1.18) / 0.86;
    fx.shape(ring, {
      name: 'ring', space: 'ground', at: 0.06, dur: ringDur, size: ringQuad,
      color: 'accent', color2: 'secondary', color3: 'core',
      glow: soft ? 0.5 : 0.12,
      alpha: (u) => { const t = ringT(u); return ease.smooth(clamp01(t / 0.12)) * ease.smooth(clamp01((ringEnd - t) / 0.44)); },
      p: {
        radius: (u) => {
          const t = ringT(u);
          const g = ease.outCubic(clamp01((t - 0.06) / Math.max(0.1, rise * 0.9)));
          return 0.36 + 0.5 * g;
        },
        width: (u) => {
          const t = ringT(u);
          const g = clamp01((t - 0.06) / Math.max(0.1, rise * 0.9));
          return (0.05 + 0.09 * (1 - ease.outCubic(g))) * (1 - ease.in(clamp01((t - SINK_AT) / Math.max(0.05, ringEnd - SINK_AT))));
        },
        bloom: 1,
      },
    });

    // 5. Crown flash where the climbing trails meet at the top.
    fx.shape(burst, {
      name: 'crown', at: seal - 0.04, dur: 0.5, pos: [0, crest],
      size: (u) => 0.36 * R * ease.outCubic(clamp01(u / 0.18)) * (1 - ease.in(clamp01((u - 0.2) / 0.8))),
      color: 'accent', color2: 'core', color3: 'primary',
      glow: soft ? 0.85 : 0.16,
      p: { spikes: 8, sharp: 1.6, inner: 0.22, jitter: 0.35 },
    });

    // 6. Loose sparks rise off the base ring and drift up around the dome.
    const sparkCount = Math.max(1, Math.round(sparks * fx.intensity));
    fx.field({
      name: 'sparks', sprite: 'spark', at: 0.14, emit: Math.max(0.3, rise + 0.55), count: sparkCount,
      life: [0.55, 1.0],
      from3d: { shape: 'box', at: [0, 0.08, 0], w: R * 2.0, h: 0.16, d: R * 2.0 },
      dir: Math.PI / 2, spread: 2.0,
      speed: [0.35 * k, 1.0 * k], gravity: -0.3, drag: 1.7,
      depth: R * 0.35,
      size: [0.042 * k, 0.092 * k], aspect: [1.2, 2.4],
      sizeOver: (u) => ease.out(clamp01(u / 0.12)) * (1 - ease.in(clamp01((u - 0.6) / 0.4))),
      alphaOver: (u) => clamp01(u / 0.1) * clamp01((1 - u) / 0.35),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.85 : 0.15,
    });

    // 7. Dust puffs spread along the floor around the foot of the stakes.
    const dustCount = Math.max(1, Math.round(14 * fx.intensity));
    fx.field({
      name: 'dust', sprite: 'puff', space: 'ground', at: 0.08, emit: Math.max(0.25, rise + 0.25), count: dustCount,
      life: [0.5, 0.95],
      from: { shape: 'ring', r: R * 0.99 },
      speed: [0.25 * k, 0.75 * k], drag: 2.2,
      size: [0.06 * k, 0.15 * k],
      sizeOver: (u) => ease.out(clamp01(u / 0.15)) * (1 - ease.in(clamp01((u - 0.45) / 0.55))),
      alphaOver: (u) => clamp01(u / 0.12) * clamp01((1 - u) / 0.4),
      color: ['secondary', 'primary'],
      glow: soft ? 0.1 : 0.02,
    });

    fx.sound('whoosh', { at: START - 0.04, volume: 0.5, pitch: 0.72 });
    fx.sound('shield', { at: Math.max(0, seal), volume: 0.55, pitch: 0.8 });
    fx.feel({ shake: 0.1, at: Math.max(0, seal) });
  },
});
