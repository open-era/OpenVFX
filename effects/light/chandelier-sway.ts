import { defineEffect, keys, TAU, type Fx, type Vec2, type Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { SPINDLE_PROFILE, taperCup, wickLight } from '../../shapes/light-chandelier-sway.ts';

type Param = 'pairs' | 'span' | 'chain' | 'swing' | 'beats' | 'drop' | 'flame' | 'scroll';

/** Azimuth of each matched arm pair around the vertical axis; its cosine keeps the 2D left-right spread. */
function pairAzimuth(rank: number, count: number): number {
  if (count <= 2) return (rank > 0.5 ? 1 : -1) * (Math.PI / 6);
  if (rank > 0.75) return 0;
  if (rank > 0.25) return (50 * Math.PI) / 180;
  return (-65 * Math.PI) / 180;
}

function chandelier(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { pairs, span, chain, swing, beats, drop, flame, scroll } = fx.p as Record<Param, number>;
    const count = Math.round(pairs);
    const phase = fx.rand.angle();
    const pace = calm ? 1 : Math.round(beats);
    const force = (calm ? 0.12 : 1) * Math.sqrt(fx.intensity);
    const wave = (u: number) => TAU * pace * u + phase;
    const angle = (u: number) => Math.min(0.34, swing * force) *
      (0.86 * Math.sin(wave(u)) + 0.14 * Math.sin(wave(u) * 2 + 0.72));
    // All rigid fittings turn around the hook. Depth is measured down from that pivot, and the swing
    // turns the fixture about the depth axis, so x and y turn together while z stays put.
    const plane = (x: number, depth: number, u: number): Vec2 => {
      const a = angle(u);
      return [x * Math.cos(a) + depth * Math.sin(a), x * Math.sin(a) - depth * Math.cos(a)];
    };
    const place = (x: number, depth: number, z: number, u: number): Vec3 => {
      const [px, py] = plane(x, depth, u);
      return [px, py, z];
    };
    const close = { size: keys([0, 1], [0.18, 0.85], [0.42, 0]) };
    const fade = { alpha: keys([0, 1], [0.18, 1], [0.42, 0]) };
    const wire = { head: 1, tail: 0, taper: () => 1, close: {
      size: keys([0, 1], [0.18, 0.7], [0.52, 0]), alpha: keys([0, 1], [0.4, 1], [0.52, 0]),
    } };
    const hub = chain + 1.43;
    const gauge = fx.look.theme.pixel ? 1.65 : fx.look.solid > 0 ? 1.25 : 1;
    // The turned metal spindle and hub as one solid lathe, hung from the hook and turning about it as it sways.
    // The flat 2D look-down draws a solid at cos(30) of its height, so the collars and hub are tall enough to
    // meet the ribbon arms and garlands in both views.
    fx.mesh({
      name: 'spindle', geometry: { kind: 'lathe', profile: SPINDLE_PROFILE, segments: 10 },
      size: 1, pos: [0, 0, 0], tilt: (u: number): number => -angle(u), variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.08,
      close: fade, fallback: 'none',
    });
    fx.shape(ring, { name: 'spindle', pos: [0, 0, 0], size: [0.15, 0.18], color: 'primary', color2: 'accent',
      p: { radius: 0.62, width: 0.33, bloom: 0 }, close });
    fx.ribbon({ ...wire, name: 'spindle', segments: 8, width: 0.132 * gauge,
      path: (s, u): Vec3 => place(0, 0.05 + (hub - 0.05) * s, 0, u),
      taper: s => 0.65 + 0.51 * s + 1.75 * Math.pow(s, 9), color: ['secondary', 'primary', 'secondary'] });
    // The drops swing a fraction of a beat late and stay closer to plumb than the frame.
    const jewel = (x: number, depth: number, z: number, length: number, width: number) => {
      const lag = fx.rand.range(0.45, 0.86);
      const tilt = (u: number) => 0.52 * angle(u) + 0.12 * force * Math.sin(wave(u) - lag);
      const hang = (s: number, u: number): Vec3 => {
        const [px, py] = plane(x, depth, u);
        return [px + length * s * Math.sin(tilt(u)), py - length * s * Math.cos(tilt(u)), z];
      };
      fx.ribbon({ ...wire, name: 'crystals', path: hang, width: 0.06 * gauge, segments: 2, color: 'accent' });
      const cut = (s: number) => Math.min(s / 0.4, (1 - s) / 0.6);
      const facet = (s: number, u: number): Vec3 => hang(1 + (s - 0.5) * 2.84 * width / length, u);
      fx.ribbon({ ...wire, name: 'crystals', segments: 5, path: facet, width: 1.56 * width,
        taper: cut, color: ['primary', 'accent', 'primary'] });
      fx.ribbon({ ...wire, name: 'crystals', segments: 4, width: 0.55 * width, taper: cut,
        color: ['accent', 'core', 'accent'], path(s, u): Vec3 {
          const [px, py, pz] = facet(s, u);
          return [px + 0.4 * width * cut(s) * Math.sin(wave(u) - lag) * force, py, pz];
        } });
    };
    jewel(0, hub, 0, drop * 1.54, 0.215);
    const sockets: { x: number; depth: number; z: number }[] = [];
    for (const side of [-1, 1]) {
      for (let i = count; i >= 1; i--) {
        const rank = count > 1 ? (i - 1) / (count - 1) : 1;
        const x = side * span * (i - 0.24) / (count - 0.24);
        const depth = hub - 0.13 - rank * 0.42;
        const slip = Math.tan(pairAzimuth(rank, count));
        const armPoint = (s: number): Vec2 => {
          const t = 1 - s;
          const reach = s * (1.38 * t * t + 3 * t * s + s * s);
          return [x * reach, hub + scroll * (1.1 - 0.52 * rank) * 4 * t * s + (depth - hub) * s * s];
        };
        const arm = (s: number, u: number): Vec3 => {
          const [xp, dp] = armPoint(s);
          return place(xp, dp, xp * slip, u);
        };
        if (i === count) {
          fx.ribbon({ ...wire, name: 'garlands', segments: 10, width: 0.079 * gauge, color: ['accent', 'primary', 'accent'],
            path: (s, u): Vec3 => {
              const xp = x * s;
              return place(xp, chain + (depth - chain) * s + 1.95 * s * (1 - s), xp * slip, u);
            } });
        }
        fx.ribbon({ ...wire, name: 'arms', segments: 10, width: 0.117, taper: s => 0.82 + 0.45 * s ** 6,
          color: ['secondary', 'primary', 'secondary'], path: arm });
        const [jx, jd] = armPoint(0.69);
        jewel(jx, jd, jx * slip, drop * (1 - rank * 0.23), 0.128);
        sockets.push({ x, depth, z: x * slip });
      }
    }
    // Painted candle cups and flames seated at each socket in space.
    const w = Math.min(0.24, 0.44 * span / (count - 0.24));
    const size = flame * (0.8 + 0.2 * Math.sqrt(fx.intensity));
    for (const { x, depth, z } of sockets) {
      fx.shape(taperCup, { name: 'candles', pos: (u: number): Vec3 => place(x, depth - 0.2, z, u), rot: angle,
        size: [w, 0.32], color: 'primary', color2: 'secondary', color3: 'accent', close });
      const flick = fx.rand.angle();
      const pulse = (u: number) => 0.96 + (calm ? 0.02 : 0.1) * Math.sin(TAU * 7 * u + flick);
      fx.shape(wickLight, { name: 'flames', size, pos: (u: number): Vec3 => place(x, depth - 0.46 - 0.33 * size, z, u),
        rot: angle, color: 'core', color2: 'accent', color3: 'primary', glow: 0.72, close,
        p: { height: pulse, bend: (u: number) => force * (0.31 * Math.cos(wave(u)) + 0.1 * Math.sin(5 * TAU * u + flick)) } });
    }
    fx.sound('whoosh', { loop: true, volume: 0.08, pitch: 0.73 });
  };
}

export default defineEffect({
  id: 'light.chandelier-sway', category: 'light', title: 'Chandelier swaying in a breeze',
  use: 'Anchor at a ceiling hook to swing a chandelier and its candle flames together in a draft.',
  find: {
    en: ['chandelier swaying in breeze', 'swinging crystal chandelier', 'hanging candle lights', 'wind rocking a ceiling candelabra'],
    zh: ['微风中摇摆的吊灯', '摇晃的水晶吊灯', '风吹烛光吊灯', '悬挂的多臂烛台'],
  },
  kind: 'flame', objects: ['spindle', 'crystals', 'garlands', 'arms', 'candles'],
  events: ['fire.burn'], timing: 'loop', duration: 5, release: 0.55,
  center: [0, -1.65], extent: 2.41, extentMax: 3.3,
  params: {
    pairs: { default: 2, min: 2, max: 3, about: 'Number of matched pairs of candle arms.' },
    span: { default: 1.57, min: 1.23, max: 1.95, about: 'Half the spread of the outer candles.' },
    chain: { default: 0.94, min: 0.55, max: 1.4, about: 'Length from the hanging ring to the upper collar.' },
    swing: { default: 0.19, min: 0.045, max: 0.31, about: 'Swing angle in radians at the ceiling hook.' },
    beats: { default: 2, min: 1, max: 3, about: 'Complete swings per five seconds.' },
    drop: { default: 0.42, min: 0.22, max: 0.6, about: 'Length of the strings carrying the cut glass drops.' },
    flame: { default: 0.51, min: 0.34, max: 0.63, about: 'Size of each flame and its pool of light.' },
    scroll: { default: 0.39, min: 0.19, max: 0.54, about: 'Depth of the bow in each curved metal arm.' },
  },
  variants: {
    ballroom: { about: 'Six golden candles move slowly over a long fringe of glass.',
      colors: ['#e8a742', '#924637', '#ffe7a6'], params: { pairs: 3, span: 1.95, drop: 0.59, beats: 1, swing: 0.09 } },
    draught: { about: 'A sharp draft sends a short, high chandelier rocking quickly.',
      params: { chain: 0.55, swing: 0.31, beats: 3, drop: 0.23, flame: 0.38 }, parts: { garlands: { off: true } } },
    chapel: { about: 'Tall blue flames burn on a narrow, low-hanging iron fixture.',
      colors: ['#5086bb', '#333670', '#7de8ff'], params: { span: 1.24, chain: 1.38, flame: 0.63, scroll: 0.23 },
      parts: { crystals: { off: true } } },
    windChains: { about: 'Bare steel chains and arms sway gently and slowly in a cool breeze, with no candles.',
      colors: ['#c7d2dd', '#4f5b68', '#eef5ff'], params: { chain: 1.4, swing: 0.085, beats: 1, span: 1.4 },
      parts: { candles: { off: true }, flames: { off: true }, crystals: { off: true } } },
  },
  build: chandelier(false), reduced: chandelier(true),
});
