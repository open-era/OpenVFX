import { defineEffect } from '../../core/index.ts';

const turn = Math.PI * 2;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'nature.root-drift',
  title: 'Forest leaves drifting against roots',
  category: 'nature',
  use: 'Place at the foot of a tree where a breeze sweeps loose leaves into the forks of exposed roots.',
  find: {
    en: ['forest leaves drifting against roots', 'windblown leaf litter', 'leaves caught in tree roots', 'woodland floor breeze', 'autumn leaves skittering'],
    zh: ['林间落叶飘到树根旁', '树根积叶', '秋风卷落叶', '林地微风', '落叶打旋'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2.25, extentMax: 2.85, center: [0, 0.28],
  kind: 'motes', objects: ['roots'],
  params: {
    count: { default: 12, min: 7, max: 17, about: 'Number of leaves sharing a gust.' },
    size: { default: 0.23, min: 0.16, max: 0.31, about: 'Half length of each leaf blade.' },
    reach: { default: 1.82, min: 1.15, max: 2.3, about: 'Distance the gust travels across the ground.' },
    flutter: { default: 0.22, min: 0.06, max: 0.38, about: 'Sideways sweep of a leaf as it rolls over.' },
    travel: { default: 0.62, min: 0.45, max: 0.8, about: 'Share of each cycle spent moving before the leaf lodges.' },
    rootWidth: { default: 0.42, min: 0.26, max: 0.56, about: 'Thickness of the exposed roots at their forks.' },
    spread: { default: 1, min: 0.72, max: 1.26, about: 'Spacing between root tips and the leaves caught there.' },
  },
  variants: {
    autumn: { about: 'A thick scatter of copper and ochre leaves gathers under russet bark.', colors: ['#e48930', '#713525', '#efbf46', '#fff1af'], params: { count: 17, travel: 0.48, flutter: 0.32 } },
    fernGrove: { about: 'Broad green blades roll slowly into widely forked roots.', colors: ['#69b849', '#284f39', '#b2d94b', '#eeffc4'], speed: 0.76, params: { count: 8, size: 0.3, spread: 1.22 } },
    frost: { about: 'A brisk draft carries small silver leaves across a frost-blue forest floor.', colors: ['#82c7dd', '#405479', '#bcc7fb', '#efffff'], speed: 1.28, params: { size: 0.17, reach: 2.25, flutter: 0.36, rootWidth: 0.3 } },
    seedHusks: { about: 'Pale seed husks float on a light breeze and lodge in thick root forks.', colors: ['#dcc27a', '#8b6f3f', '#f4e9bd', '#b9a75a'], speed: 0.82, params: { count: 17, size: 0.17, flutter: 0.36, travel: 0.8, reach: 1.6, rootWidth: 0.54 } },
  },
  build(fx) {
    const { count, size, reach, flutter, travel, rootWidth, spread } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const close = { size: (u: number) => 1 - smooth(u / 0.84), alpha: (u: number) => 1 - smooth((u - 0.62) / 0.22) };
    // Each row is a root's shoulder, two bends, tip and relative girth.
    const wood: [number, number, number, number, number, number, number, number, number][] = [
      [1.58, 1.75, 1.38, 0.76, 1.67, -0.31, 1.94, -0.62, 1.55],
      [1.51, 1.45, 0.93, 0.15, 0.51, 1.03, -0.84, 0.35, 1.03],
      [0.58, 0.58, 0.08, 0.67, 0.07, 1.11, -0.57, 1.13, 0.34],
      [1.52, 1.32, 1.26, -0.19, 0.66, 0.37, 0.28, -0.5, 1.18],
      [1.49, 0.91, 1.67, -0.91, 0.23, -0.48, -1.14, -1.04, 0.96],
      [0.83, -0.52, 0.45, -0.81, 0.65, -1.1, 0.03, -1.3, 0.46],
    ];
    for (const [ax, ay, bx, by, cx, cy, dx, dy, girth] of wood) {
      const w = rootWidth * girth * k;
      for (const ridge of [false, true]) {
        fx.ribbon({
          name: 'roots', color: ridge ? ['primary', 'accent', 'secondary'] : 'secondary',
          width: u => w * (ridge ? 0.34 + 0.12 * Math.sin(turn * u + dx) : 1), glow: 0, close, segments: 16,
          head: ridge ? u => 0.77 + 0.18 * Math.sin(turn * u + dy) : 1,
          taper: s => (1 - s) ** 0.67 * (1 + 0.1 * Math.sin(17 * s + dx)),
          path: s => {
            const t = 1 - s;
            const offset = ridge ? 0.24 * w * t * smooth(s / 0.18) : 0;
            return [k * (t ** 3 * ax + 3 * t * t * s * bx + 3 * t * s * s * cx + s ** 3 * dx) - offset,
              k * spread * (t ** 3 * ay + 3 * t * t * s * by + 3 * t * s * s * cy + s ** 3 * dy) + offset];
          },
        });
      }
    }
    // These are grounded paths, not free fall. Each one ends at a particular fork.
    const n = Math.max(3, Math.round(count * fx.intensity));
    for (let i = 0; i < n; i++) {
      const phase = (i * 0.618034 + 0.13) % 1;
      const lane = i % 3;
      const tilt = Math.sin(i * 4.3 + 1) * 0.78;
      const x = [0.73, 0.32, 0.57][lane]! - 0.19 * (i % 5);
      const y = ([-0.12, 0.52, -0.68][lane]! + tilt * 0.11 + (lane === 2 ? 0.18 * x : 0)) * spread;
      const blade = size * (1.06 + 0.23 * Math.sin(i * 3.8)) * k;
      const age = (u: number) => (u + phase) % 1;
      const envelope = (u: number) => smooth(age(u) / 0.09) * smooth((1 - age(u)) / 0.14);
      const wave = (u: number) => turn * (age(u) * 2.4 + phase);
      const pose = (s: number, u: number, stem: boolean): [number, number] => {
        const a = age(u) / travel;
        const loose = 1 - smooth(a);
        const beat = wave(u);
        const rock = Math.sin(beat) * loose;
        const angle = tilt + rock * 1.18 + 0.32 * Math.sin(beat * 2) * loose;
        const spine = stem ? s - 0.19 : s;
        const along = (2 * spine - 1) * blade * envelope(u);
        const curl = 0.17 * blade * Math.sin(spine * Math.PI) * envelope(u);
        return [k * (x - (reach + x) * loose + flutter * rock) + along * Math.cos(angle) - curl * Math.sin(angle),
          k * (y + loose * (0.52 + tilt) + flutter * Math.cos(beat) * loose) + along * Math.sin(angle) + curl * Math.cos(angle)];
      };
      fx.ribbon({ name: 'leaves', segments: 8, color: i % 2 ? 'accent' : 'primary', close, glow: 0.08,
        path: (s, u) => pose(s, u, false), taper: s => Math.sin(Math.PI * s) ** 0.78 * (1.28 - 0.58 * s),
        width: u => blade * envelope(u) * (1 - 0.55 * Math.sin(wave(u)) ** 2 * (1 - smooth(age(u) / travel))),
      });
      fx.ribbon({ name: 'veins', segments: 4, color: ['secondary', 'core'], close, glow: 0,
        path: (s, u) => pose(s, u, true), taper: s => 1 - s * s,
        width: u => 0.21 * blade * envelope(u),
      });
    }
    fx.sprites({ name: 'chaff', sprite: 'mote', rate: 5 * fx.intensity, life: [0.55, 1],
      from: { shape: 'disc', r: 0.42 }, dir: Math.PI, spread: 1.2, speed: [0.42, 1.35], gravity: 0.6,
      size: [0.025, 0.05], sizeOver: u => Math.sin(u * Math.PI), color: ['primary', 'accent'], glow: 0.14,
      close: { size: u => 1 - smooth(u / 0.32) } });
    fx.sound('whoosh', { loop: true, volume: 0.12, pitch: 0.74 });
  },
});
