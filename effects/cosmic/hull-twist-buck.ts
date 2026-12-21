import { clamp01, defineEffect, ease, fade, fall, keys, materialShape, type Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { hullPlate, wreckHull } from '../../shapes/cosmic-hull-twist-buck.ts';

const DURATION = 2;
type Controls = 'hullSize' | 'twist' | 'buck' | 'plates' | 'sparks' | 'chips' | 'blast' | 'gas';

/** Shared builder: `calm` is the reduced-motion version, a slow twisting drift without the hard jolts. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { hullSize, twist, buck, plates, sparks, chips, blast, gas } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const H = hullSize * k;
  const phase = fx.rand.angle();
  const lean = fx.rand.range(-0.22, 0.22);
  const skew = fx.rand.range(-0.35, 0.35);
  const plateSeed = fx.rand.angle();

  // Seconds of the three bucks: the hull lurches, springs back and twists another notch each time.
  const t1 = 0.30, t2 = 0.86, t3 = 1.40;
  const time = (u: number) => u * DURATION;

  // A sharp lurch with a damped spring settle; reduced motion turns the same step into a slow lean.
  const lurch = (t: number, at: number, amp: number) => {
    const x = t - at;
    if (x <= 0) return 0;
    if (calm) return amp * 0.35 * ease.smooth(clamp01(x / 0.95));
    return amp * (1 - Math.exp(-x * 22)) * (1 + 0.3 * Math.exp(-x * 8) * Math.sin(x * 34));
  };
  const bump = (t: number, at: number) => {
    const x = (t - at) / 0.13;
    return Math.exp(-x * x) * (calm ? 0.3 : 1);
  };
  const flareAt = (t: number) => bump(t, t1) + 0.85 * bump(t, t2) + 1.15 * bump(t, t3);

  const twistAt = (t: number) => phase + 0.35 * (calm ? 0.6 * ease.smooth(t / DURATION) : t / DURATION)
    + twist * (skew + lurch(t, t1, 0.55) + lurch(t, t2, 0.85) + lurch(t, t3, 0.7));
  const pitchAt = (t: number) => lean + 0.22 * Math.sin(phase + 1.1 * t) * (calm ? 0.5 : 1)
    + buck * (lurch(t, t1, 0.62) - lurch(t, t2, 0.92) + lurch(t, t3, 0.7));

  // The hull shrinks away over the last fifth so nothing lingers after the play.
  const presence = (u: number) => 1 - ease.in(clamp01((u - 0.80) / 0.17));
  const swell = (t: number) => 1 + 0.09 * buck * (calm ? 0.35 : 1) * (bump(t, t1) + bump(t, t2) + bump(t, t3));
  const hullScale = (u: number) => H * presence(u) * swell(time(u));
  const hullRot = (u: number) => twistAt(time(u));
  const hullTilt = (u: number) => pitchAt(time(u));

  // ---- hull: the broken fuselage itself, one rigid assembly of meshes sharing the twist and buck curves.
  fx.mesh({
    name: 'hull', geometry: 'chunks', size: (u) => 1.05 * hullScale(u), rot: hullRot, tilt: hullTilt,
    variation: 0, spin: 0, gravity: 0, speed: 0, lift: 0, drag: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.28,
    fallback: {
      shape: wreckHull,
      spec: {
        name: 'hull', size: (u) => 1.16 * hullScale(u), rot: (u) => -hullTilt(u),
        color: 'primary', color2: 'secondary', color3: 'accent',
        alpha: (u) => 1 - clamp01((u - 0.84) / 0.16),
        p: { fold: 0.22 + 0.22 * twist, breach: 0.6 + 0.4 * gas },
      },
    },
  });
  fx.mesh({
    name: 'hull', geometry: 'shards', count: 3, size: (u) => 0.7 * hullScale(u),
    radius: (u) => 0.7 * hullScale(u), rot: hullRot, tilt: hullTilt,
    variation: 0.32, spin: 0, gravity: 0, speed: 0, lift: 0, drag: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.6, emissive: 0.18, fallback: 'none',
  });
  fx.mesh({
    name: 'hull', geometry: 'ring3', size: (u) => 1.28 * hullScale(u), rot: hullRot, tilt: (u) => hullTilt(u) + 0.68,
    variation: 0, spin: 0, gravity: 0, speed: 0, lift: 0, drag: 0,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.22, fallback: 'none',
  });
  fx.mesh({
    name: 'hull', geometry: 'column', size: (u) => 1.5 * hullScale(u), rot: hullRot, tilt: (u) => hullTilt(u) + 0.85,
    variation: 0, spin: 0, gravity: 0, speed: 0, lift: 0, drag: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.6, emissive: 0.12, fallback: 'none',
  });
  fx.mesh({
    name: 'hull', geometry: 'spikes', size: (u) => 1.05 * hullScale(u), rot: hullRot, tilt: (u) => hullTilt(u) - 0.98,
    variation: 0, spin: 0, gravity: 0, speed: 0, lift: 0, drag: 0,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.6, emissive: 0.25, fallback: 'none',
  });

  // ---- breach: hot light and glow on the torn flank, flaring on every buck.
  const hx = 0.36 * H, hy = 0.28 * H;
  const breachPos = (u: number): [number, number] => {
    const a = -pitchAt(time(u));
    const s = presence(u) * swell(time(u));
    const c = Math.cos(a), n = Math.sin(a);
    return [(hx * c - hy * n) * s, (hx * n + hy * c) * s];
  };
  fx.shape(glow, {
    name: 'hull', pos: breachPos,
    size: (u) => H * presence(u) * (0.34 + 0.28 * clamp01(flareAt(time(u)))),
    color: 'core', color2: 'accent',
    alpha: (u) => presence(u) * clamp01(0.32 + 0.7 * flareAt(time(u))), glow: 0.85,
    p: { radius: 0.95, power: 2.3 },
  });
  fx.light({
    name: 'hull', color: 'accent', radius: 3.0 * H, pos: [hx, hy],
    intensity: (u) => presence(u) * (0.35 + 1.5 * clamp01(flareAt(time(u)))),
  });

  // ---- plates: torn hull plating shed on the first and last buck, tumbling out with zero gravity.
  const platePush = 2.25 * blast * k;
  for (const [t0, share, spinSign] of [[t1, 0.45, 1], [t3, 0.8, -1]] as const) {
    const dur = DURATION - t0 - 0.04;
    const plateCurve = (u: number) => 0.22 * k * (1 - 0.15 * u) * (1 - ease.in(clamp01((u - 0.55) / 0.42)));
    fx.mesh({
      name: 'plates', geometry: 'shards', at: t0, dur, count: Math.max(1, Math.round(plates * share * fx.intensity)),
      radius: 0.68 * H, variation: 0.42, spin: 6.5 * spinSign * (calm ? 0.4 : 1),
      speed: platePush, lift: 0.5 * blast * k, gravity: 0, drag: 0.9,
      size: plateCurve, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.14,
      fallback: {
        shape: hullPlate,
        spec: {
          name: 'plates', at: t0, dur, size: (u) => 0.34 * H * (1 - 0.15 * u) * (1 - ease.in(clamp01((u - 0.55) / 0.42))),
          pos: (u) => {
            const a = plateSeed + spinSign * 3.6 * u;
            return [Math.cos(a) * (0.7 + 1.7 * u) * H, Math.sin(a) * (0.4 + 0.9 * u) * H];
          },
          rot: (u) => plateSeed + spinSign * 5 * u,
          color: 'primary', color2: 'secondary', color3: 'accent',
          alpha: (u) => 1 - clamp01((u - 0.68) / 0.3), p: { shear: 0.4 },
        },
      },
    });
  }

  // ---- chips: small splinters and hull grit thrown out of the breach in three dimensions.
  for (const [t0, emit] of [[t1, 0.07], [t3, 0.07]] as const) {
    fx.field({
      name: 'chips', sprite: 'shard', at: t0, emit, count: Math.round(chips * fx.intensity),
      from: { shape: 'disc', r: 0.18 * H, at: [hx, hy] },
      from3d: { shape: 'sphere', at: [hx, 0.1 * H, 0.26 * H], r: 0.24 * H },
      speed: [0.7 * blast * k, 2.6 * blast * k], drag: 1.6, dragZ: 1.6, gravity: 0, gravityZ: 0,
      life: [0.3, 0.5], size: [0.055 * k, 0.12 * k], aspect: [1.0, 1.6],
      rot: [-3.14, 3.14], spin: [-7, 7], sizeOver: (u) => 1 - 0.4 * u, alphaOver: fall(0.4),
      color: ['primary', 'secondary', 'accent'], glow: 0.12,
    });
  }

  // ---- sparks: hot arc and metal sparks flying radially out of the breach.
  for (const [t0, emit] of [[t1, 0.08], [t3, 0.08]] as const) {
    fx.field({
      name: 'sparks', sprite: 'spark', at: t0, emit, count: Math.round(sparks * fx.intensity),
      from: { shape: 'disc', r: 0.08 * H, at: [hx, hy] },
      from3d: { shape: 'sphere', at: [hx, 0.1 * H, 0.26 * H], r: 0.14 * H },
      speed: [1.1 * blast * k, 3.6 * blast * k], drag: 2.2, dragZ: 2.2, gravity: 0, gravityZ: 0,
      life: [0.24, 0.5], size: [0.05 * k, 0.1 * k], aspect: [2.2, 4.2],
      rot: 'velocity', sizeOver: fall(0.35), alphaOver: fall(0.3),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.9,
      flow: { strength: 0.16 * k, z: 0.1, scale: 0.6, scroll: 1.2 },
    });
  }

  // ---- vent: freezing propellant mist blasting out of the breach (fx.volume; billow is its fallback shape).
  const ventR = H * (0.45 + 0.22 * gas);
  for (const [t0, dur, reach] of [[t1, 1.35, 1.05], [t3, 0.52, 0.7]] as const) {
    fx.volume({
      name: 'vent', fallback: billow, at: t0, dur,
      pos: (u) => [hx * 1.1 + reach * H * u, hy + reach * 0.85 * H * u],
      size: (u) => ventR * (0.28 + 0.78 * ease.outCubic(u)),
      thickness: 0.85, density: 0.5 + 0.6 * gas, turbulence: 0.85, flow: 0.55,
      ...materialShape('smoke'),
      alpha: keys([0, 0.6], [0.16, 1], [1, 0]), glow: 0.62,
      p: { age: (u) => u, light: (u) => 2.2 * (1 - u), relief: 1 },
    });
  }

  fx.feel({ at: t1, shake: 0.14 });
  fx.feel({ at: t2, shake: 0.18 });
  fx.feel({ at: t3, shake: 0.24 });
  fx.sound('hiss', { at: 0.24, volume: 0.45, pitch: 0.7 });
  fx.sound('heavy', { at: t1, volume: 0.55, pitch: 0.72 });
  fx.sound('heavy', { at: t2, volume: 0.6, pitch: 0.82 });
  fx.sound('boom', { at: t3, volume: 0.68, pitch: 0.9 });
}

export default defineEffect({
  id: 'cosmic.hull-twist-buck',
  title: 'Hull twisting and bucking',
  category: 'cosmic',
  use: 'Play where a wrecked spacecraft hull hangs in space and bucks and twists, shedding plates, sparks and venting gas.',
  find: {
    en: ['space wreckage twisting and bucking', 'broken hull tumbling in space', 'wrecked spacecraft bucking', 'twisting hull wreck', 'derelict ship jerking in space'],
    zh: ['太空残骸扭曲颠簸', '破损船体翻滚', '飞船残骸扭动', '太空废船晃荡'],
  },
  events: ['hit.heavy', 'explode.small'],
  timing: 'once',
  duration: DURATION,
  extent: 3.0,
  extentMax: 4.9,
  kind: 'debris',
  objects: ['hull'],
  params: {
    hullSize: { default: 1.12, min: 0.82, max: 1.5, about: 'Size of the broken hull and how far its booms and ring reach.' },
    twist: { default: 1, min: 0.35, max: 1.8, about: 'How far the wreck twists around its axis in bucking steps.' },
    buck: { default: 1, min: 0.35, max: 1.7, about: 'Strength of the buckling tilt and its size pulse.' },
    plates: { default: 14, min: 5, max: 26, about: 'Hull plates torn off on each burst.' },
    sparks: { default: 56, min: 16, max: 90, about: 'Hot sparks flung from the breach on each buck.' },
    chips: { default: 66, min: 20, max: 110, about: 'Small chips and splinters thrown from the breach.' },
    blast: { default: 1, min: 0.5, max: 1.7, about: 'Ejection speed of shed plates, chips and sparks.' },
    gas: { default: 0.8, min: 0.2, max: 1.2, about: 'Size and density of the venting gas plume.' },
  },
  variants: {
    quietDrift: {
      about: 'A slow, heavy wreck that turns gently and sheds little, for distant derelicts.',
      params: { twist: 0.45, buck: 0.45, plates: 6, sparks: 18, chips: 26, blast: 0.7, gas: 0.5 },
    },
    violentTear: {
      about: 'A violent break-up with hard bucks, a wide spray of plates and a roaring vent.',
      params: { twist: 1.6, buck: 1.55, plates: 24, sparks: 80, chips: 100, blast: 1.5, gas: 1.05 },
    },
    coldHulk: {
      about: 'A frozen blue hulk drifting with thick white venting gas and few sparks.',
      colors: ['#8fe3ff', '#1d4a7a', '#e8fbff'],
      params: { twist: 0.6, buck: 0.7, sparks: 16, chips: 34, gas: 1.15, blast: 0.8 },
    },
    emberCore: {
      about: 'A burning wreck tearing itself apart with hot embers and a red smoke plume.',
      colors: ['#ff7a2a', '#7a1c10', '#fff1b8'],
      params: { sparks: 88, gas: 0.9, buck: 1.35, plates: 20, blast: 1.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
