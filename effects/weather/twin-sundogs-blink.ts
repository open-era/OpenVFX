import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { iceHalo, sunDog, tangentArc } from '../../shapes/twin-sundogs.ts';

type Param = 'haloRadius' | 'haloWidth' | 'sunSize' | 'dogSpan' | 'dogSize' | 'arcLift' | 'blinkDepth' | 'blinks' | 'sparkles';

/** One alternate blink: left sundog flares, then right sundog flares. 2 s is whole drawings at 12 and 15 fps. */
const PERIOD = 2;
const RELEASE = 0.5;
const ATTACK = 0.12;
const EXTENT = 3.25;
const EXTENT_MAX = 4.3;
const TAU = Math.PI * 2;

/** A soft pulse peaking once per turn at p = 0.25 and bottoming at p = 0.75. */
function pulse(p: number): number {
  const c = 0.5 + 0.5 * Math.cos(TAU * (p - 0.25));
  return Math.pow(Math.max(0, c), 2.2);
}

/** Shared builder for the full and reduced-motion versions. */
function build(fx: Fx<Param>): void {
  const p = fx.p;
  const calm = Boolean(fx.reduced);
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;

  const R = p.haloRadius * k;
  const H = p.haloWidth * k;
  const S = p.sunSize * k;
  const d = R * p.dogSpan;
  const dh = p.dogSize * k;
  const lift = p.arcLift * k;
  const blinks = Math.max(1, Math.round(p.blinks));
  const depth = Math.max(0, Math.min(1, p.blinkDepth));
  const trough = 1 - depth;
  const shut = { size: (e: number) => Math.max(0, 1 - e / 0.6) };

  const litAt = (u: number, side: number): number => {
    if (calm) return 0.72;
    const raw = u * blinks + (side > 0 ? 0.5 : 0);
    const key = ((raw % 1) + 1) % 1;
    return trough + depth * pulse(key);
  };
  const active = (u: number): number => (calm ? 0.72 : Math.max(litAt(u, -1), litAt(u, 1)));

  const spin = fx.rand.angle();
  const breathe = (u: number): number => (calm ? 1 : 1 + 0.045 * Math.sin(TAU * u));

  // The sun at the centre: soft corona, rays and hot disc.
  if (!flat) {
    fx.shape(glow, {
      name: 'sun', size: S * 3.5, color: 'secondary', color2: 'accent', alpha: 0.82,
      p: { radius: 1, power: 2.3 }, close: shut,
    });
  }
  fx.shape(burst, {
    name: 'sun', size: (u: number) => S * 2.5 * breathe(u),
    rot: (u: number) => spin + (calm ? 0 : 0.10 * Math.sin(TAU * u)),
    color: 'secondary', color2: 'core', alpha: 1, glow: flat ? 0 : 0.55,
    p: { spikes: 12, sharp: 1.9, inner: 0.18, jitter: 0.32 }, close: shut,
  });
  fx.shape(disc, {
    name: 'sun', size: S / 0.62, color: 'secondary', color2: 'core', alpha: 1, glow: flat ? 0 : 0.5,
    p: { radius: 0.62, hole: -0.1, bloom: 0.55 }, close: shut,
  });

  // The 22-degree ice halo and its parhelic circle.
  const haloSize = R / 0.84;
  fx.shape(iceHalo, {
    name: 'halo', size: haloSize, color: 'secondary', color2: 'primary', color3: 'accent', alpha: 1,
    p: { radius: 0.84, width: (H * 0.5) / haloSize, band: 0.65, glow: flat ? 0 : 0.9, lit: active },
    close: shut,
  });

  // The upper tangent arc above the halo.
  const arcSize = R + lift + 0.55;
  fx.shape(tangentArc, {
    name: 'arcs', size: arcSize, color: 'accent', color2: 'primary', color3: 'core', alpha: 1,
    glow: flat ? 0 : 0.4,
    p: { radius: R / arcSize, lift: lift / arcSize, width: (0.22 * k) / arcSize, span: 0.95, lit: active, glow: 0.6 },
    close: shut,
  });

  // The twin sun dogs on the left and right of the sun, alternating.
  for (const side of [-1, 1]) {
    const pos: [number, number] = [side * d, 0];
    fx.shape(sunDog, {
      name: 'sundogs', pos, size: [dh * 1.55, dh],
      color: 'core', color2: 'accent', color3: 'primary', alpha: 1, glow: flat ? 0 : 0.35,
      p: { lit: (u: number) => litAt(u, side), flip: side, tail: 1, flare: 1, glow: 0.95 },
      close: shut,
    });
  }

  // Ice glints twinkling along each side of the halo with that side's flare.
  const glintAngles = [0.20, 0.56, 0.94];
  for (const side of [-1, 1]) {
    for (let i = 0; i < glintAngles.length; i += 1) {
      const a = (glintAngles[i] as number) + fx.rand.range(-0.04, 0.04);
      const rf = 1.06 + fx.rand.range(-0.05, 0.05);
      const pos: [number, number] = [side * R * rf * Math.cos(a), R * rf * Math.sin(a)];
      const base = (0.17 + 0.045 * (i % 2)) * k * p.sparkles;
      const shift = (i - 1) * 0.035 * side;
      const glit = (u: number): number => 0.35 + 0.65 * litAt(u + shift, side);
      const gr = fx.rand.angle();
      fx.shape(burst, {
        name: 'glints', pos, size: (u: number) => base * glit(u), rot: gr,
        color: 'core', color2: 'accent', alpha: 1, glow: flat ? 0 : 0.85,
        p: { spikes: 4, sharp: 1.9, inner: 0.12, jitter: 0.15 }, close: shut,
      });
    }
  }

  fx.sound('hum', { loop: true, volume: 0.16, pitch: 0.84 });
  fx.sound('sweep', { when: 'stop', volume: 0.24, pitch: 0.72 });
}

export default defineEffect({
  id: 'weather.twin-sundogs-blink',
  title: 'Alternating sun dogs',
  category: 'weather',
  use: 'Place at the sun in a cold, clear sky when twin sun dogs should blink at each other in turn inside a 22-degree ice halo with an upper tangent arc, looping over a wintry scene until the sky clears.',
  find: {
    en: ['twin sundogs blinking alternately', 'alternating sun dogs', 'two sundogs flashing in turn', 'parhelia blinking left and right', 'solar halo with twin dogs', 'ice halo alternate flashes'],
    zh: ['双幻日交替闪烁', '两个幻日轮流亮', '太阳两侧幻日闪烁', '冰晶日晕双幻日', '交替闪烁的幻日'],
  },
  events: ['weather.snow'],
  timing: 'loop',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: EXTENT,
  extentMax: EXTENT_MAX,
  kind: 'sky',
  objects: ['sun'],
  params: {
    haloRadius: { default: 2.05, min: 1.6, max: 2.55, about: 'Radius of the 22-degree ice halo around the sun, in units.' },
    haloWidth: { default: 0.1, min: 0.06, max: 0.17, about: 'Thickness of the halo ring, in units.' },
    sunSize: { default: 0.5, min: 0.34, max: 0.72, about: 'Radius of the sun disc inside the halo, in units.' },
    dogSpan: { default: 1, min: 0.84, max: 1.08, about: 'How far each sundog sits from the sun, as a share of the halo radius.' },
    dogSize: { default: 0.74, min: 0.46, max: 0.98, about: 'Half-height of each sundog\'s rainbow lens, in units.' },
    arcLift: { default: 0.62, min: 0.34, max: 0.86, about: 'How high the upper tangent arc lifts above the halo, in units.' },
    blinkDepth: { default: 0.72, min: 0.25, max: 0.92, about: 'How far each sundog dims while the other one flashes, as a share of its full glow.' },
    blinks: { default: 1, min: 1, max: 2, about: 'How many alternating flashes the pair makes in one loop, rounded to a whole number.' },
    sparkles: { default: 1, min: 0.5, max: 1.6, about: 'Size of the small ice glints twinkling along each side of the halo.' },
  },
  variants: {
    roseDusk: {
      about: 'Warm copper, rose and gold sun dogs flare around a swollen low sun with a wide soft halo.',
      colors: ['#ff8a4a', '#b03a6a', '#ffd36b', '#fff5dc'],
      params: { haloRadius: 2.3, sunSize: 0.62, dogSize: 0.78, haloWidth: 0.12, blinkDepth: 0.88, arcLift: 0.42 },
    },
    polarNoon: {
      about: 'A crisp cold noon: a small white sun, tight icy halo and narrow blue-white dogs flashing briskly.',
      colors: ['#bfe9ff', '#4f86d8', '#8ff3ff', '#ffffff'],
      params: { haloRadius: 1.85, haloWidth: 0.06, dogSize: 0.5, sunSize: 0.4, blinks: 2, blinkDepth: 0.86, arcLift: 0.62, sparkles: 1.3 },
    },
    iceCrown: {
      about: 'A broad halo crowned by a tall tangent arc, with wide slow gentle sundogs and sparse glittering ice.',
      params: { haloRadius: 2.45, arcLift: 0.78, dogSize: 0.72, haloWidth: 0.13, blinkDepth: 0.45, blinks: 1, sparkles: 0.55 },
    },
  },
  build,
  reduced: build,
});
