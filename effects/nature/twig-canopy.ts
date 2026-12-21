import { clamp01, defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { canopyEgg } from '../../shapes/twig-canopy.ts';

const duration = 2.8;
const pi = Math.PI;
function smooth(t: number) {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'nature.twig-canopy', category: 'nature', title: 'Twigs arching over eggs',
  use: 'Place at the foot of a nest when two forked twigs curl together to shelter the eggs.',
  find: {
    en: ['twigs arching over eggs', 'branches bend over a clutch', 'bird nest twig canopy', 'shelter speckled eggs', 'woven bower grows'],
    zh: ['细枝弯成拱形护住鸟蛋', '树枝在鸟巢上方交叉', '枝条拱棚', '遮护一窝斑点鸟蛋'],
  },
  events: ['pickup.item'], timing: 'once', duration, elemental: true,
  extent: 2.05, extentMax: 2.55, center: [0, 1.24], kind: 'creep', objects: ['nest', 'eggs'],
  params: {
    span: { default: 1.36, min: 1.18, max: 1.62, about: 'Distance from the nest centre to either twig root.' },
    height: { default: 1.78, min: 1.44, max: 2.2, about: 'Rise of the arch above the woven rim.' },
    count: { default: 3, min: 1, max: 4, about: 'Number of eggs nestled beneath the canopy.' },
    eggSize: { default: 1, min: 0.8, max: 1.14, about: 'Size of the shells relative to their spacing.' },
    thickness: { default: 0.19, min: 0.135, max: 0.26, about: 'Width of the twigs at their roots.' },
    bud: { default: 0.38, min: 0.21, max: 0.52, about: 'Length of the new leaves at the forks.' },
    bend: { default: 0.4, min: 0.26, max: 0.54, about: 'Fraction of the play spent growing and bending the twigs.' },
  },
  variants: {
    hazel: { about: 'A low hazel arch with broad green leaves shelters two pale eggs.',
      colors: ['#a16832', '#563525', '#94c54b', '#fff2cf'], params: { count: 2, height: 1.46, bud: 0.51, thickness: 0.18 } },
    winter: { about: 'A spare silvery arch grows slowly over one large blue egg.',
      colors: ['#83b9d5', '#354561', '#b9e7ff', '#f6ffff'], params: { count: 1, span: 1.2, eggSize: 1.12, thickness: 0.14, bend: 0.53 }, parts: { leaves: { off: true } } },
    bramble: { about: 'Tall purple briars meet quickly above four small eggs and scatter golden pollen.',
      colors: ['#aa557c', '#472e58', '#fcb851', '#ffe7d0'], params: { span: 1.58, height: 2.15, count: 4, bend: 0.27, bud: 0.26 }, speed: 1.2 },
  },
  build(fx) {
    const { span, height, count, eggSize, thickness, bud, bend } = fx.p as Record<
      'span' | 'height' | 'count' | 'eggSize' | 'thickness' | 'bud' | 'bend', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const release = (u: number) => 1 - smooth((u - 0.8) / 0.17);
    const scale = (u: number) => k * smooth(u / 0.12) * release(u);
    // Ribbons take pairs. Project right, height and distance towards the viewer together.
    const project = (x: number, y: number, z: number, u: number): [number, number] =>
      [x * scale(u), (y - z * 0.32) * scale(u)];
    fx.shape(disc, { name: 'nest', space: 'ground', dur: duration, color: 'dark',
      size: [u => 0.81 * span * scale(u), u => 0.18 * span * scale(u)], alpha: 0.48, p: { radius: 0.9, hole: -0.1 } });

    // The rear and front halves of a shallow woven bowl straddle the shells.
    const weave = (front: number) => {
      for (let j = 0; j < 6; j++) {
        const tilt = fx.rand.range(-0.085, 0.085);
        const wide = 0.72 + j * 0.083;
        fx.ribbon({ alpha: release, name: 'nest', dur: duration, segments: 18, width: u => (0.16 - 0.012 * j) * scale(u),
          color: j % 2 ? ['primary', 'accent', 'accent', 'primary'] : ['secondary', 'primary', 'secondary'],
          taper: s => 0.08 + 0.92 * Math.sin(pi * s) ** 0.38,
          path(s, u) {
            const t = 2 * s - 1;
            const z = front * (0.32 + 0.048 * j) * (1 - t * t);
            return project(span * wide * t, 0.19 + j * 0.086 + t * tilt + 0.23 * t * t
              + 0.045 * Math.sin(12 * t + 2.5 * j + phase), z, u);
          } });
      }
    };
    weave(-1);
    const spacing = span * 1.63 / Math.max(n, 2.5);
    const radius = Math.min(0.48, spacing * 0.58) * eggSize;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) * 0.5) * spacing;
      const z = i % 2 ? 0.16 : -0.12;
      const lean = -x * 0.27 + fx.rand.range(-0.085, 0.085);
      const r = radius * fx.rand.range(0.95, 1.04);
      const show = (u: number) => r * scale(u) * smooth((u - 0.025 * i) / 0.15);
      fx.shape(canopyEgg, { name: 'eggs', dur: duration, pos: u => project(x, 0.39 + 1.16 * r, z, u),
        size: [show, u => 1.32 * show(u)], rot: lean, color: 'core', color2: 'primary', color3: 'secondary',
        p: { turn: fx.rand.range(-5, 5) } });
    }
    weave(1);

    for (const side of [-1, 1]) {
      const delay = side < 0 ? 0.105 : 0.16;
      const growth = (u: number) => (calm ? 0.75 : 0.12) + (calm ? 0.25 : 0.88) * smooth((u - delay) / bend);
      const kink = fx.rand.range(0.035, 0.066);
      const reach = pi * (side < 0 ? 0.61 : 0.57);
      const stem = (s: number, u: number): [number, number, number] => {
        const tip = s * s;
        const a = reach * s - (1 - growth(u)) * tip * 0.95;
        const flex = calm ? 0 : 0.045 * Math.sin(12 * u + phase) * tip;
        const joint = kink * Math.sin(19 * s + side) * Math.sin(pi * s);
        return [side * (span * (Math.cos(a) - 0.12 * (1 - s) ** 6) + joint + 0.13 * Math.sin(pi * s)) + flex,
          0.53 + height * Math.sin(a) + side * 0.085 * tip - 0.45 * joint + 0.14 * (1 - s) ** 5,
          0.19 + side * 0.31 * Math.sin(pi * 0.72 * s)];
      };
      fx.ribbon({ alpha: release, name: 'twigs', dur: duration, segments: 32, head: growth,
        color: ['secondary', 'primary', 'primary', 'accent'], width: u => thickness * scale(u),
        taper: s => (1 - 0.42 * s - 0.49 * s ** 10) * (1 + 0.12 * Math.cos(36 * s)),
        path: (s, u) => project(...stem(s, u), u) });
      for (let j = 0; j < 4; j++) {
        const root = 0.16 + j * 0.214 + fx.rand.range(-0.025, 0.025);
        const angle = (j === 1 ? 2.18 : 0.98 + 0.37 * j) + fx.rand.range(-0.2, 0.2);
        const len = fx.rand.range(0.31, 0.49);
        const sprout = (u: number) => smooth((growth(u) - root) / 0.18);
        const fork = (s: number, u: number): [number, number, number] => {
          const [x, y, z] = stem(root, u);
          const l = len * sprout(u) * s;
          return [x + side * l * Math.cos(angle + 0.28 * s), y + l * Math.sin(angle), z + l * (j % 2 ? 0.45 : -0.38)];
        };
        fx.ribbon({ alpha: release, name: 'twigs', dur: duration, segments: 6, color: ['primary', 'secondary'],
          path: (s, u) => project(...fork(s, u), u), width: u => thickness * (0.66 + 0.16 * fx.look.solid) * sprout(u) * scale(u), taper: s => 1 - 0.65 * s });
        if (j !== 1) {
          const dir = angle - 0.65 + fx.rand.range(-0.35, 0.35);
          const leaf = (u: number) => bud * sprout(u) ** 2 * (1 - j * 0.08);
          fx.ribbon({ alpha: release, name: 'leaves', dur: duration, segments: 10, color: ['primary', 'accent', 'accent'],
            width: u => 0.48 * leaf(u) * scale(u), taper: s => Math.sin(pi * s) ** 0.8,
            path(s, u) {
              const [x, y, z] = fork(0.72, u);
              const l = leaf(u) * s;
              return project(x + side * l * Math.cos(dir), y + l * (Math.sin(dir) + 0.34 * (1 - s)), z + l * 0.4, u);
            } });
        }
      }
    }
    const meet = 0.16 + bend;
    fx.field({ name: 'pollen', at: duration * meet, emit: 0.09, count: Math.round(14 * fx.intensity),
      sprite: 'mote', from3d: { shape: 'sphere', at: [0, (height + 0.42) * k, 0.23 * k], r: 0.14 * k },
      life: [0.26, Math.min(0.58, duration * (0.9 - meet) - 0.09)], speed: [0.55 * k, 1.45 * k], gravity: 2.8, drag: 1.5, dragZ: 1.1,
      size: [0.045 * k, 0.076 * k], sizeOver: u => 1 - smooth(u), color: ['core', 'accent', 'primary'], glow: 0.35 });
    fx.sound('whoosh', { at: duration * (0.12 + 0.35 * bend), volume: 0.13, pitch: 1.18 });
    fx.sound('hit', { at: duration * meet, volume: 0.09, pitch: 1.42 });
  },
});
