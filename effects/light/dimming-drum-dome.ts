import { defineEffect, ease } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { drumCanopy, ropeDrum } from '../../shapes/dimming-drum-dome.ts';

const duration = 1.6;
const TAU = Math.PI * 2;
const ringRadius = 0.62;

/** Local barrel height relative to the drum half-width, from the depth parameter. */
const drumHeight = (depth: number): number => depth * 1.25;
/** Height of each hoop band round the rims, local units. */
const hoopBand = (h: number): number => Math.min(0.14, h * 0.22);

/** Barrel shell turned round its axis, with raised hoops at both rims and a slightly swollen waist. */
const bodyProfile = (depth: number): readonly Vec2[] => {
  const h = drumHeight(depth);
  const b = hoopBand(h);
  return [
    [0.94, 0], [1.0, 0], [1.04, 0.012], [1.04, b], [1.0, b + 0.022],
    [1.0, h - b - 0.022], [1.04, h - b], [1.04, h - 0.012], [1.0, h], [0.94, h],
  ];
};

/** Stretched drumhead: a shallow dome capping the shell on top. */
const skinProfile = (depth: number): readonly Vec2[] => {
  const h = drumHeight(depth);
  return [[0.99, h - 0.012], [0.94, h + 0.001], [0.78, h + 0.022], [0.48, h + 0.038], [0, h + 0.048]];
};

/** Luminous vaulted canopy: a half ellipsoid with a flared luminous lip resting on the drumhead. */
const domeProfile = (depth: number, crown: number, rim: number, spread: number): readonly Vec2[] => {
  const h = drumHeight(depth);
  const base = spread;
  const skirt = base * (1.1 + rim * 1.6);
  const z0 = h + 0.014;
  const rise = base * (crown / 0.68) * 0.92;
  const pts: [number, number][] = [[0, z0 - 0.014], [skirt, z0 - 0.014], [skirt, z0 + 0.016], [base, z0 + 0.04]];
  const steps = 6;
  for (let i = 1; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 0.5;
    pts.push([i === steps ? 0 : base * Math.cos(a), z0 + 0.04 + (rise - 0.04) * Math.sin(a)]);
  }
  return pts;
};

export default defineEffect({
  id: 'light.dimming-drum-dome',
  title: 'Dimming light dome on drum',
  category: 'light',
  use: 'Place at the centre of a drumhead as the light from a drumbeat dies away, hiding the drum if the scene already draws it.',
  find: {
    en: ['dimming light dome on drum', 'drumhead glow fading', 'light hemisphere on a drum', 'drumbeat afterglow'],
    zh: ['鼓面上渐暗的光罩', '鼓面半球光效', '鼓声余辉', '鼓面光芒消退'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 1.85, extentMax: 2.55,
  kind: 'glow', objects: ['drum'], elemental: true,
  params: {
    radius: { default: 1.12, min: 0.74, max: 1.5, about: 'Radius of the drumhead in units.' },
    depth: { default: 0.52, min: 0.33, max: 0.69, about: 'Depth of the drum shell relative to its frame.' },
    cords: { default: 5, min: 3, max: 8, about: 'Number of V-shaped cord pairs across the front hoop.' },
    crown: { default: 0.68, min: 0.4, max: 0.77, about: 'Height of the dome as a fraction of its light field.' },
    rim: { default: 0.044, min: 0.018, max: 0.095, about: 'Thickness of the luminous edge of the canopy.' },
    decay: { default: 1.45, min: 0.65, max: 2.8, about: 'How quickly the dome loses its light after the beat.' },
    spread: { default: 0.85, min: 0.58, max: 0.96, about: 'Fraction of the skin covered by the dome at its brightest.' },
  },
  variants: {
    kettle: { about: 'A deep, tightly laced drum holds a tall amber light for a slow beat.',
      colors: ['#ff9229', '#812b42', '#ffd468'], params: { depth: 0.68, cords: 7, crown: 0.77, decay: 0.76 }, speed: 0.8 },
    rimTap: { about: 'A low, narrow blue cap goes out quickly on a shallow drum.',
      colors: ['#4fcaff', '#37338c', '#81ffce'], params: { depth: 0.34, crown: 0.42, spread: 0.65, decay: 2.55 }, speed: 1.3 },
    fullBeat: { about: 'A broad rose dome with a heavy rim lights the whole drumhead.',
      colors: ['#ff5086', '#622e99', '#ffb658'], params: { radius: 1.36, rim: 0.085, spread: 0.96, cords: 3 } },
  },
  build(fx) {
    const { radius, depth, cords, crown, rim, decay, spread } = fx.p as Record<
      'radius' | 'depth' | 'crown' | 'rim' | 'decay' | 'spread' | 'cords', number>;
    const phase = fx.rand.next();
    const flat = fx.look.solid > 0;
    const R = radius * Math.sqrt(fx.intensity);
    const heat = (u: number) => Math.pow(1 - u, decay);
    const close = (u: number) => 1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.7) / 0.28)));
    const lightTime = duration * 0.82;
    const h = drumHeight(depth);
    // Flat themes dissolve the solids sharply; soft themes fade them as the beat dies away.
    const fade = (u: number) => (flat ? 1 : close(u));
    const dissolve = (u: number) => (flat ? 1 - close(u) : 0);

    // 1. Barrel drum standing on the floor: turned solid shell with hoops, stretched head and lacing.
    fx.mesh({
      name: 'drum', dur: duration, size: R,
      geometry: { kind: 'lathe', profile: bodyProfile(depth), segments: 20 },
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.06,
      alpha: fade, erode: dissolve,
      fallback: {
        shape: ropeDrum,
        spec: {
          dur: duration, size: u => R / 0.8 * close(u),
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
          p: { depth, cords: Math.round(cords), phase, heat: u => heat(Math.min(1, u / 0.82)) },
          alpha: u => (flat ? 1 : close(u)),
        },
      },
    });
    fx.mesh({
      name: 'drum', dur: duration, size: R,
      geometry: { kind: 'lathe', profile: skinProfile(depth), segments: 16 },
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.7, emissive: 0.42,
      alpha: u => (flat ? 1 : close(u) * (0.45 + 0.55 * heat(Math.min(1, u / 0.82)))),
      erode: dissolve, fallback: 'none',
    });
    const vee = Math.max(2, Math.round(cords));
    const cordR = 1.03 * R;
    // Zigzag lacing across the front of the barrel between the hoops, fading out at both silhouette edges.
    fx.ribbon({
      name: 'drum', dur: duration, segments: vee * 14,
      path: (s: number): [number, number, number] => {
        const f = s * vee + phase;
        const c = f - Math.floor(f);
        const zig = 1 - Math.abs(2 * c - 1);
        const th = Math.PI * s;
        return [cordR * Math.cos(th), 0.9 * R * (0.1 * h + 0.8 * h * zig), cordR * Math.sin(th)];
      },
      width: u => 0.05 * R * close(u),
      taper: (s: number) => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, s))), 0.35),
      color: ['accent', 'accent', 'core', 'accent', 'accent'],
      alpha: u => close(u),
      glow: 0.2,
    });

    // 2. Luminous canopy: a turned half ellipsoid over the drumhead.
    fx.mesh({
      name: 'dome', dur: lightTime, size: R,
      geometry: { kind: 'lathe', profile: domeProfile(depth, crown, rim, spread), segments: 18 },
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.5 + rim * 3.5, emissive: 0.48 + 0.3 * crown,
      alpha: u => (flat ? 1 : Math.sqrt(heat(u))), erode: dissolve,
      fallback: {
        shape: drumCanopy,
        spec: {
          dur: lightTime, size: u => R * spread / 0.68 * (0.82 + 0.18 * heat(u)) * close(u), glow: 0.58,
          color: 'primary', color2: 'secondary', color3: 'core',
          p: { heat, crown: u => crown * (0.73 + 0.27 * heat(u)), rim, phase: 0.35 + 0.29 * phase, flat: flat ? 1 : 0 },
          alpha: u => (flat ? 1 : Math.sqrt(heat(u))),
        },
      },
    });

    // 3. The reflected line travels to the hoop while the cap cools, then dissolves away.
    const echo = (u: number) => R * (0.54 * spread + (0.97 - 0.54 * spread) * ease.outCubic(u));
    fx.mesh({
      name: 'resonance', at: 0.045, dur: duration * 0.68,
      geometry: 'ring3', size: echo, pos: [0, 0, R * (h + 0.03)],
      color: 'accent', color2: 'accent', color3: 'core', rim: 0.85, emissive: 0.62,
      alpha: u => (flat ? 1 : heat(u)), erode: u => (flat ? 1 - close(u) : 0),
      fallback: {
        shape: ring,
        spec: {
          at: 0.045, dur: duration * 0.68,
          size: [u => echo(u) / ringRadius, u => echo(u) * 0.268 / ringRadius], color: 'accent', color2: 'core',
          p: { radius: ringRadius, width: u => (0.1 + rim) * (1 - u) * ringRadius / 0.8, bloom: 0.45 }, glow: 0.55,
          alpha: u => (flat ? close(u) : heat(u)),
        },
      },
    });
    fx.light({ name: 'dome', dur: lightTime, color: 'primary', radius: R * 1.5, intensity: u => 1.2 * heat(u) });
    fx.sound('hit', { volume: 0.38, pitch: 0.74 });
  },
});
