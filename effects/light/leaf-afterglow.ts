import { defineEffect } from '../../core/index.ts';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'light.leaf-afterglow',
  title: 'Glowing leaf afterimage',
  category: 'light',
  use: 'Play at the midpoint of a woodland dash to leave luminous leaf outlines fading behind the caster.',
  find: {
    en: ['glowing leaf outline fading behind', 'leaf afterimage trail', 'luminous leaf silhouette', 'forest dash', 'fading leaf echoes'],
    zh: ['发光叶片轮廓逐渐消散', '树叶残影', '叶脉光迹', '森林冲刺拖尾'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 1.5, elemental: true,
  extent: 2.6, extentMax: 3.4,
  kind: 'echo', objects: [],
  params: {
    length: { default: 2.25, min: 1.65, max: 2.8, about: 'Length of the blade from the stem to its tip.' },
    breadth: { default: 0.51, min: 0.33, max: 0.65, about: 'Fullness of the leaf relative to its length.' },
    width: { default: 0.117, min: 0.075, max: 0.155, about: 'Thickness of the illuminated rim.' },
    travel: { default: 2.75, min: 1.95, max: 3.55, about: 'Distance the leading leaf glides across the cast.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of leaf impressions left in the wake.' },
    linger: { default: 0.56, min: 0.32, max: 0.73, about: 'Seconds each imprint takes to disappear.' },
    bend: { default: 0.12, min: 0.04, max: 0.2, about: 'Bow of the midrib as a fraction of the blade length.' },
  },
  variants: {
    willow: { about: 'A long slender blade leaves a procession of fine trailing leaves.', params: { length: 2.7, breadth: 0.33, count: 5, travel: 3.5, width: 0.081 } },
    autumn: { about: 'A broad copper leaf hangs in the air after a slow cast.', colors: ['#ff872e', '#ba3823', '#ffd752', '#fff6bf'], speed: 0.78, params: { breadth: 0.64, bend: 0.19, count: 2, linger: 0.7 } },
    quickstep: { about: 'A compact bright stroke sheds a single short-lived echo for a quick dodge.', speed: 1.45, params: { length: 1.7, width: 0.11, count: 1, linger: 0.35, travel: 2.25 } },
    quills: {
      about: 'A spine of narrow straight quill strokes leaves a soft amber afterglow in fading echoes.',
      colors: ['#ffe4a8', '#ffb45e', '#fff8ea', '#ff9a45'],
      speed: 0.85,
      stretch: [1, 0.18],
      params: { length: 2.8, breadth: 0.33, width: 0.1, travel: 3.5, count: 5, linger: 0.7, bend: 0.04 },
      parts: { veins: { off: true } },
    },
  },
  build(fx) {
    const { length, breadth, width, travel, count, linger, bend } = fx.p as Record<'length' | 'breadth' | 'width' | 'travel' | 'count' | 'linger' | 'bend', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const tilt = fx.rand.range(0.77, 1.02);
    const swing = fx.rand.range(0.23, 0.38) * (fx.reduced ? 0.12 : 1);
    const depthPhase = fx.rand.range(0, Math.PI * 2);
    const copies = fx.reduced ? 1 : Math.round(count);
    const distance = travel * (fx.reduced ? 0.24 : 1);
    const progress = (t: number) => 1 - (1 - clamp(t / 0.79)) ** 1.65;

    // The wake remembers the leaf's pose at release, rather than following its current rotation.
    for (let i = 0; i <= copies; i++) {
      const lead = i === copies;
      const at = lead ? 0 : 0.065 + 0.52 * i / copies;
      const dur = lead ? 1.43 : linger;
      const stamp = progress(at);
      const size = length * k * (lead ? 1 : 0.43 + 0.22 * stamp);
      const line = width * k * (lead ? 1 : 0.85);
      const open = (u: number) => smooth(u / (lead ? 0.12 : 0.14));
      const fade = (u: number) => smooth((1 - u) / (lead ? 0.45 : 0.7));
      const strength = (u: number) => open(u) * fade(u);
      const edge = (s: number) => Math.sin(Math.PI * s) * (0.64 - 0.32 * s) * breadth;
      // The trailing echoes fall back in depth and each keeps its own curl, so the wake opens in space.
      const back = lead ? 0 : -(copies - i) * 0.19 * k * (flat ? 0.35 : 1);
      const echoPhase = depthPhase + (lead ? 0 : 1.6 * i);
      const point = (s: number, across: number, u: number): [number, number, number] => {
        const p = lead ? progress(u * dur) : stamp;
        const a = tilt + swing * Math.sin(5.2 * p + 0.65);
        const l = size * (0.85 + 0.15 * open(u)) * (flat ? 0.42 + 0.58 * fade(u) : 1);
        const x = (s - 0.5) * l;
        const y = (bend * Math.sin(Math.PI * s) + across) * l;
        const drift = lead ? 0 : distance * k * (0.12 + 0.18 * stamp + 0.16 * u);
        // Across the blade the leaf is creased along the midrib and cupped toward the viewer;
        // along it the blade arches and pitches in depth, twisting gently as it travels.
        const cs = clamp(s);
        const along = Math.sin(Math.PI * cs);
        const q = across / (breadth * 0.64);
        const pitch = (lead ? 0.15 : 0.1) * Math.sin(2.4 * p + echoPhase);
        const fold = 0.1 * Math.abs(q) * along;
        const roll = 0.14 * q * along * Math.sin(1.8 * p + echoPhase * 1.4);
        const cup = 0.06 * q * q * along;
        const arch = (0.11 + 0.03 * Math.sin(2.1 * p + echoPhase)) * along;
        const twist = 0.06 * q * Math.sin(2.2 * cs + echoPhase * 1.3 + 2.6 * p);
        const z = back + l * (pitch * (s - 0.5) + fold + roll + cup + arch + twist);
        return [
          (p - 0.5) * distance * k - drift + x * Math.cos(a) - y * Math.sin(a),
          (p - 0.5) * distance * k * 0.23 + swing * k * Math.sin(5.4 * p) - drift * 0.35 + x * Math.sin(a) + y * Math.cos(a),
          z,
        ];
      };
      const tail = (u: number) => lead
        ? smooth((u - 0.71) / (flat ? 0.19 : 0.29))
        : smooth((u - 0.51) / (flat ? 0.36 : 0.49));
      for (const side of [-1, 1]) {
        const path = (s: number, u: number) => point(s, side * edge(s), u);
        const taper = (s: number) => 0.43 + 0.72 * Math.sin(Math.PI * s) ** 0.65;
        if (lead) {
          fx.ribbon({ name: 'aura', path, segments: 28, dur, tail, taper,
            width: u => line * (flat ? 1.65 : 3.5) * strength(u),
            color: ['secondary', 'primary', 'secondary'], glow: 0.72,
            alpha: flat ? 1 : u => 0.24 * strength(u) });
        }
        fx.ribbon({ name: lead ? 'outline' : 'echoes', path, at, dur, segments: lead ? 28 : 14, tail, taper,
          width: u => line * strength(u), alpha: flat ? 1 : u => strength(u) * (lead ? 1 : 0.76),
          color: lead ? ['primary', 'accent', 'core', 'primary'] : ['secondary', 'primary', 'accent'], glow: 0.56 });
        const veinCount = lead ? 3 : 0;
        for (let j = 0; j < veinCount; j++) {
          const root = 0.13 + j * 0.21 + 0.028 * side;
          fx.ribbon({ name: 'veins', dur, segments: 10,
            path: (s, u) => {
              const t = root + 0.22 * s * (0.57 + 0.43 * s);
              return point(t, side * edge(t) * s * (1.38 - 0.5 * s), u);
            },
            head: u => smooth((u - 0.06 - j * 0.045) / 0.15) * smooth((0.74 + 0.035 * j - u) / 0.23),
            taper: s => 1 - 0.82 * s, width: u => line * 0.62 * strength(u),
            color: ['accent', 'primary'], glow: 0.44 });
        }
      }
      fx.ribbon({ name: lead ? 'midrib' : 'echoes', at, dur, segments: lead ? 20 : 10, tail,
        path: (s, u) => point(-0.17 + s * 1.14, 0, u),
        taper: s => 1 - 0.84 * s, width: u => line * (lead ? 0.95 : 0.7) * strength(u),
        alpha: flat ? 1 : u => strength(u) * (lead ? 1 : 0.68),
        color: ['primary', 'core', 'accent'], glow: 0.5 });
    }
    fx.sound('sweep', { pitch: 1.42, volume: 0.18 });
    fx.sound('sparkle', { at: 0.42, pitch: 1.16, volume: 0.13 });
  },
});
