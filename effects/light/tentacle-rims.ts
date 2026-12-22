import { defineEffect, keys, TAU } from '../../core/index.ts';
import { suckerFoot, suckerLip } from '../../shapes/tentacle-rims.ts';

type Controls = 'count' | 'girth' | 'curl' | 'cup' | 'rim' | 'beats' | 'chase' | 'turns';

function cubic(a: number, b: number, c: number, d: number, t: number) {
  const v = 1 - t;
  return v * v * (v * a + 3 * t * b) + t * t * (3 * v * c + t * d);
}

export default defineEffect({
  id: 'light.tentacle-rims', category: 'light', title: 'Pulsing tentacle suction cups',
  use: 'Centre on a sea creature’s curling arm to signal a grip as its suction cups light up from base to tip.',
  find: {
    en: ['tentacle suction cups pulsing rim', 'glowing octopus suckers', 'bioluminescent tentacle', 'squid grip warning'],
    zh: ['触手吸盘边缘脉动', '章鱼吸盘发光', '发光触须', '鱿鱼触手抓取预警'],
  },
  events: ['charge.gather'], elemental: true,
  timing: 'loop', duration: 2, release: 0.48, extent: 2.35, extentMax: 2.65,
  kind: 'rings', objects: ['arm', 'mantle', 'sockets'],
  params: {
    count: { default: 6, min: 4, max: 7, about: 'Number of suction cups along the curling arm.' },
    girth: { default: 1.34, min: 1.04, max: 1.58, about: 'Width of the arm near its root in units.' },
    curl: { default: 0.86, min: 0.35, max: 1.18, about: 'How far the narrow tip hooks back on itself.' },
    cup: { default: 0.55, min: 0.39, max: 0.62, about: 'Size of each suction pad relative to the arm width.' },
    rim: { default: 0.19, min: 0.12, max: 0.26, about: 'Thickness of the illuminated lip relative to the pad.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole waves of contraction per cycle.' },
    chase: { default: 0.18, min: 0, max: 1, about: 'Share of the light concentrated in a rotating arc, 0 for an even pulse.' },
    turns: { default: 1, min: -2, max: 3, about: 'Whole turns of the wet reflection per cycle, negative for clockwise.' },
  },
  variants: {
    rotatingCupRimLights: {
      about: 'Bright arcs chase around broad cup rims in unison for a rotating light signal.',
      params: { chase: 1, turns: 2, count: 5, rim: 0.25, cup: 0.62, beats: 1 },
      colors: ['#267297', '#172451', '#22efda', '#fff8bd'],
    },
    deepSea: {
      about: 'A narrow, tightly hooked arm carries a slow wave of violet and blue light.',
      params: { girth: 1.06, curl: 1.18, beats: 1, count: 7, chase: 0 },
      colors: ['#8359d0', '#231d58', '#15bfd6', '#c1fff6'],
    },
    grapple: {
      about: 'A heavy arm with five large suckers pulses rapidly before a grab.',
      params: { count: 5, girth: 1.57, curl: 0.4, beats: 4, rim: 0.24 },
      colors: ['#e45871', '#632347', '#ffac3d', '#fff0a7'],
    },
  },
  build(fx) {
    const { count, girth, curl, cup, rim, beats, chase, turns } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const lean = fx.rand.range(-0.12, 0.12);
    const calm = fx.reduced;
    const close = { size: keys([0, 1], [0.13, 1.03], [0.52, 0.36], [0.8, 0]),
      alpha: keys([0, 1], [0.45, 1], [0.72, 0]) };
    // The taper closes at both ends. The second Bezier bends back over the stem.
    const taper = (s: number) => Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - s / 0.14) ** 2))
      * (1 - 0.84 * s) * Math.min(1, Math.sqrt((1 - s) * 10));
    const spine = (s: number, u: number, lift = 0): [number, number, number] => {
      const flex = lean + (calm ? 0 : 0.12 * Math.sin(TAU * u - 4 * s + phase));
      const t = s < 0.64 ? s / 0.64 : (s - 0.64) / 0.36;
      const x = s < 0.64 ? cubic(-1.88, 0.32, -0.2, 0.86, t)
        : cubic(0.86, 1.97, 1.46, 1.42 - 1.1 * curl, t);
      const y = s < 0.64 ? cubic(-1.32, -1.72, 0.29, 0.64, t)
        : cubic(0.64, 1.01, 2.14, 1.97 - 0.63 * curl, t);
      const z = -0.78 + 1.36 * s + 0.42 * Math.sin(s * Math.PI * 1.35) + (calm ? 0 : 0.2 * Math.sin(TAU * u - 4 * s + phase)) + lift;
      return [k * (x + s * flex), k * (y + s * s * flex), k * z];
    };
    fx.ribbon({ name: 'arm', path: (s, u) => spine(s, u, 0), width: k * girth, taper, segments: 64,
      color: ['secondary', 'primary', 'secondary'], glow: 0, close });
    fx.ribbon({ name: 'mantle', path: (s, u) => spine(s, u, 0.14 * taper(s)), width: k * girth * 0.78, taper, segments: 64,
      color: ['primary', 'secondary', 'primary'], glow: 0, close });

    const along = (f: number) => 0.115 + 0.78 * (1.51 * f - 0.51 * f * f);
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const s = along(f);
      const jitter = fx.rand.range(-0.13, 0.13);
      const pulse = (u: number) => {
        const a = (calm ? 1 : Math.round(beats)) * TAU * u + phase - TAU * f + jitter;
        return calm ? 0.48 + 0.09 * Math.cos(a) : (0.5 + 0.5 * Math.cos(a)) ** 2;
      };
      const pad = k * girth * cup * taper(s) * (1 + 0.18 * f * f) * Math.sqrt(7 / n);
      // Allow for the oval projection when fitting two moving rims into a bend.
      const gap = (j: number, u: number) => {
        if (j < 0 || j >= n) return Infinity;
        const [x, y] = spine(s, u);
        const [nx, ny] = spine(along(j / (n - 1)), u);
        return Math.hypot(x - nx, (y - ny) / 0.86);
      };
      const size = (u: number) => Math.min(pad, 0.59 * Math.min(gap(i - 1, u), gap(i + 1, u)))
        * (0.87 + 0.16 * pulse(u));
      const angle = (u: number) => phase + jitter + (calm ? 0 : TAU * Math.round(turns) * u);
      fx.shape(suckerFoot, { name: 'sockets', pos: u => spine(s, u, 0.24 * taper(s) + 0.04), facing: 'upright',
        size: [size, u => size(u) * 0.86], close,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { press: pulse } });
      fx.shape(suckerLip, { name: 'rims', pos: u => spine(s, u, 0.34 * taper(s) + 0.08), facing: 'upright',
        size: [size, u => size(u) * 0.86], close,
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.42,
        p: { press: pulse, rim, angle, chase } });
    }
    fx.sound('sparkle', { volume: 0.22 });
  },
});
