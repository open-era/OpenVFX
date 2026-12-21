import { clamp01, defineEffect, ease, fall, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

const DURATION = 1.45;

type P = 'strikes' | 'interval' | 'spacing' | 'flashSize' | 'sparks' | 'chips' | 'dust' | 'spread' | 'speed' | 'crack';
type Side = -1 | 1;
interface Hit {
  t: number;
  side: Side;
  rot: number;
}

const LEFT_SPARKS = ['core', 'primary', 'secondary'] as const;
const RIGHT_SPARKS = ['core', 'accent', 'secondary'] as const;
const LEFT_CHIPS = ['core', 'accent', 'secondary'] as const;
const RIGHT_CHIPS = ['core', 'primary', 'secondary'] as const;
const LEFT_DUST = ['secondary', 'primary', 'accent'] as const;
const RIGHT_DUST = ['secondary', 'accent', 'primary'] as const;

function buildEffect(fx: Fx<P>, calm: boolean): void {
  const { strikes, interval, spacing, flashSize, sparks, chips, dust, spread, speed, crack } =
    fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const xs = spacing * k;
  const flashR = flashSize * k;
  const turn = fx.rand.angle();
  const tilt = fx.rand.range(-0.12, 0.12);
  const pace = calm ? 0.72 : 1;

  // Alternating impacts: each strike lands on the opposite contact point, left then right.
  // In reduced motion the rapid stutter becomes one calm pair of alternating strikes.
  const hits: Hit[] = calm
    ? [{ t: 0, side: -1, rot: turn }, { t: 0.42, side: 1, rot: turn + 0.63 }]
    : Array.from({ length: Math.max(2, Math.round(strikes)) }, (_, i) => {
      const side: Side = i % 2 === 0 ? -1 : 1;
      return { t: i === 0 ? 0 : Math.max(0, i * interval + fx.rand.range(-0.012, 0.012)), side, rot: turn + i * 0.63 };
    });

  // ---- Ground cracks creeping out in steps from each alternating contact point (3D ground mesh).
  for (const side of [-1, 1] as const) {
    const sideHits = hits.filter((h) => h.side === side);
    const grow = (t: number): number => {
      let landed = 0;
      let lastT = -1;
      for (const h of sideHits) if (t >= h.t) { landed += 1; lastT = h.t; }
      if (landed === 0) return 0;
      const prev = landed === 1 ? 0 : Math.min(1, 0.42 + 0.29 * (landed - 2));
      const cur = calm ? 1 : Math.min(1, 0.42 + 0.29 * (landed - 1));
      return prev + (cur - prev) * ease.outCubic(clamp01((t - lastT) / 0.09));
    };
    const crackSize = (u: number): number => crack * k * 1.25 * grow(u * DURATION);
    const fadeOut = (u: number): number => 1 - ease.in(clamp01((u - 0.8) / 0.16));
    const c1 = side < 0 ? 'primary' : 'accent';
    fx.mesh({
      name: 'cracks', at: 0, dur: DURATION, geometry: 'cracks',
      count: Math.max(1, Math.round(2 * fx.intensity)),
      pos: [side * xs, 0, 0.02], rot: turn * 0.55 + side * 0.85, variation: 0.5,
      size: crackSize, erode: (u: number) => ease.in(clamp01((u - 0.8) / 0.16)),
      color: c1, color2: 'secondary', color3: 'core', rim: 0.7, emissive: 0.9,
      fallback: {
        shape: ring,
        spec: {
          space: 'ground', dur: DURATION, size: crackSize, color: c1, color2: 'secondary', color3: 'core',
          alpha: fadeOut, glow: 0.5,
          p: { radius: ramp(0.35, 0.82, ease.outCubic), width: ramp(0.12, 0.03, ease.out) },
        },
      },
    });
  }

  // ---- Per-strike layers: alternating flashes, floor rings, lights, feel and sound.
  for (const h of hits) {
    const x = h.side * xs;
    const c1 = h.side < 0 ? 'primary' : 'accent';

    // The pop: a starburst that snaps open and is gone in a few frames.
    fx.shape(burst, {
      name: 'flash', at: h.t, dur: 0.11, pos: [x, 0.1],
      size: ramp(flashR * 0.34, flashR, ease.outExpo), rot: h.rot,
      color: c1, color2: 'core', alpha: fall(0.32), glow: 0.92,
      p: { spikes: h.side < 0 ? 7 : 8, sharp: 2.2, inner: ramp(0.38, 0.12), jitter: 0.55 },
    });
    // A soft halo only where the theme can draw soft light; flat themes paint only the solid burst.
    if (fx.look.edge > 0.2) {
      fx.shape(glow, {
        name: 'flash', at: h.t, dur: 0.1, pos: [x, 0.1],
        size: ramp(flashR * 0.55, flashR * 1.5, ease.outCubic),
        color: c1, color2: 'core', alpha: fall(0.18), glow: 1, p: { power: 1.8 },
      });
    }

    // Floor scuff ring rolling outward across the ground from the contact point.
    fx.shape(ring, {
      name: 'rings', space: 'ground', at: h.t + 0.006, dur: 0.25, pos: [x, 0],
      size: flashR * 1.12, color: 'secondary', color2: c1,
      alpha: fall(0.2, ease.out), glow: 0.55,
      p: { radius: ramp(0.28, 0.93, ease.outCubic), width: ramp(0.15, 0.025, ease.out) },
    });

    fx.light({
      name: 'flash', at: h.t, dur: 0.14, pos: [x, 0.12], color: c1, radius: 3.4 * k,
      intensity: (u: number) => 1.7 * fx.intensity * (1 - u) * (1 - u),
    });

    if (!calm) fx.feel({ at: h.t, shake: 0.07 });
    fx.sound('hit', { at: h.t, volume: calm ? 0.62 : 0.5, pitch: h.side < 0 ? 1.16 : 0.92 });
  }

  // ---- All particle layers grouped last, so consecutive marks merge into one draw run.
  const sparkCount = Math.max(1, Math.round(sparks * fx.intensity));
  const chipCount = Math.max(1, Math.round(chips * fx.intensity));
  const dustCount = Math.max(1, Math.round(dust * fx.intensity));
  for (const h of hits) {
    const x = h.side * xs;

    // Hot sparks thrown up and out of the contact in three dimensions.
    fx.sprites({
      name: 'sparks', at: h.t + 0.008, emit: 0.022, count: sparkCount,
      sprite: 'spark',
      from: { shape: 'disc', at: [x, 0.07], r: 0.06 * k },
      flight: { from3d: { shape: 'sphere', at: [x, 0.07, 0], r: 0.06 * k }, tilt: tilt * h.side, dragZ: 1.8 },
      dir: Math.PI / 2, spread,
      speed: [0.5 * speed * k * pace, speed * k * pace], drag: 2.4, gravity: 8.5 * k,
      life: [0.16, 0.3], size: [0.03 * k, 0.058 * k], aspect: [1.8, 3.2],
      rot: 'velocity', sizeOver: fall(0.28), velocityStretch: { amount: 0.3, max: 3 },
      color: h.side < 0 ? LEFT_SPARKS : RIGHT_SPARKS, glow: 0.92,
    });

    // Angular chips kicked up and tumbling back to the ground.
    fx.sprites({
      name: 'chips', at: h.t + 0.012, emit: 0.02, count: chipCount,
      sprite: 'shard',
      from: { shape: 'disc', at: [x, 0.06], r: 0.09 * k },
      flight: { from3d: { shape: 'sphere', at: [x, 0.06, 0], r: 0.08 * k }, tilt: (0.3 + tilt) * h.side, dragZ: 1.6 },
      dir: Math.PI / 2, spread: spread * 0.9,
      speed: [0.45 * speed * k * pace, speed * 0.85 * k * pace], drag: 1.6, gravity: 11 * k,
      life: [0.16, 0.28], size: [0.042 * k, 0.082 * k], aspect: [1.25, 1.9],
      rot: [0, 6.283], spin: [-10, 10], sizeOver: fall(0.5),
      color: h.side < 0 ? LEFT_CHIPS : RIGHT_CHIPS, glow: 0.08,
    });

    // Low dust puffs lifting off the ground around the contact in three dimensions.
    if (dust > 0 && dustCount > 0) {
      fx.sprites({
        name: 'dust', at: h.t + 0.015, emit: 0.04, count: dustCount,
        sprite: 'puff',
        from: { shape: 'disc', at: [x, 0.06], r: 0.11 * k },
        flight: { from3d: { shape: 'sphere', at: [x, 0.06, 0], r: 0.11 * k }, tilt: (0.25 + tilt) * h.side, dragZ: 2.2 },
        dir: Math.PI / 2, spread: spread + 0.3,
        speed: [0.4 * k * pace, 1.25 * k * pace], drag: 2.6, gravity: 0.6,
        life: [0.22, 0.3], size: [0.085 * k, 0.16 * k], sizeOver: ramp(0.6, 1.55, ease.out),
        alpha: 0.8, alphaOver: (u: number) => Math.min(clamp01(u / 0.12), clamp01((1 - u) / 0.45)),
        rot: [0, 6.283], spin: [-1.2, 1.2],
        color: h.side < 0 ? LEFT_DUST : RIGHT_DUST, glow: 0.14,
      });
    }
  }
}

export default defineEffect({
  id: 'impact.jackhammer-flashes',
  title: 'Jackhammer impact flashes',
  category: 'impact',
  use: 'Place on the surface under a jackhammer or piston hammer when a rapid burst of alternating strikes throws paired flashes, ground cracks, sparks and chips.',
  find: {
    en: ['alternating jackhammer impact flashes', 'jackhammer flashes', 'jackhammer impact', 'rapid alternating impact flashes',
      'pneumatic drill strikes', 'repeated rapid hammer flashes', 'alternating ground impacts', 'jackhammer sparks'],
    zh: ['交替风镐冲击闪光', '风镐连续撞击', '交替冲击闪光', '风镐火花', '连续锤击闪光', '风镐敲击'],
  },
  events: ['hit.heavy', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.4,
  kind: 'spray',
  objects: [],
  needs: ['light'],
  elemental: true,
  params: {
    strikes: { default: 8, min: 4, max: 9, about: 'How many rapid alternating hammer strikes land in the burst; rounded to a whole number.' },
    interval: { default: 0.115, min: 0.07, max: 0.125, about: 'Seconds between one alternating strike and the next.' },
    spacing: { default: 0.36, min: 0.16, max: 0.55, about: 'Half the distance between the two alternating strike points in units.' },
    flashSize: { default: 0.8, min: 0.5, max: 1.15, about: 'Half-size of each impact flash and ground shock ring in units.' },
    sparks: { default: 9, min: 3, max: 20, about: 'Hot sparks thrown off by each strike; rounded to a whole number.' },
    chips: { default: 5, min: 2, max: 12, about: 'Broken chips kicked up by each strike; rounded to a whole number.' },
    dust: { default: 3, min: 0, max: 7, about: 'Dust puffs lifted around each strike; 0 for none.' },
    spread: { default: 1.55, min: 0.8, max: 2.6, about: 'Width of the upward fan of sparks and chips in radians.' },
    speed: { default: 5.2, min: 3.2, max: 7.8, about: 'Launch speed of sparks and chips in units per second.' },
    crack: { default: 0.62, min: 0.35, max: 0.95, about: 'Length of the ground cracks that spread from each strike point in units.' },
  },
  variants: {
    rapidTremor: {
      about: 'A fast tight stutter of small close-set strikes with a dense shower of sparks.',
      params: { strikes: 9, interval: 0.075, spacing: 0.24, flashSize: 0.62, sparks: 14, chips: 4, dust: 2, spread: 1.3, speed: 4.6, crack: 0.45 },
    },
    heavySlam: {
      about: 'Heavy wide alternating slams with big flashes, thick chips and long ground cracks.',
      params: { strikes: 5, interval: 0.125, spacing: 0.5, flashSize: 1.12, sparks: 12, chips: 11, dust: 6, spread: 1.95, speed: 6.7, crack: 0.92 },
    },
    sparkFountain: {
      about: 'Few strikes throwing a tall wide fountain of sparks with thin chips and no dust.',
      params: { strikes: 5, interval: 0.12, spacing: 0.3, flashSize: 0.7, sparks: 20, chips: 3, dust: 0, spread: 2.35, speed: 7.7, crack: 0.5 },
    },
  },
  build(fx) { buildEffect(fx, false); },
  reduced(fx) { buildEffect(fx, true); },
});
