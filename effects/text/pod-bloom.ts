import { defineEffect, fall } from '../../core/index.ts';

function grow(u: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (u - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

const leaf = (s: number) => Math.sin(Math.PI * s) ** 0.78;

export default defineEffect({
  id: 'text.pod-bloom',
  title: 'Seed pod lettering',
  category: 'text',
  use: 'Place the pod at the base of a victory message to grow each letter on its own flowering stem.',
  find: {
    en: ['swelling pod unfolding text stalks', 'seed pod sprouts letters', 'flowering word reveal', 'growing plant text'],
    zh: ['种荚膨胀展开文字花茎', '花苞绽放文字', '字母发芽', '植物生长字幕'],
  },
  events: ['victory'],
  needs: ['text'],
  timing: 'once',
  duration: 2.4,
  center: [0, 0.78],
  extent: 1.95,
  extentMax: 2.55,
  kind: 'growth',
  objects: ['pod'],
  params: {
    pod: { default: 0.72, min: 0.48, max: 0.96, about: 'Size of the seed case before it splits.' },
    height: { default: 1.52, min: 1.18, max: 1.98, about: 'Length of the central flower stalk.' },
    spread: { default: 1.28, min: 0.9, max: 1.74, about: 'Horizontal reach of the outer stalks.' },
    lettering: { default: 0.56, min: 0.36, max: 0.72, about: 'Letter height before fitting to the stem spacing.' },
    bend: { default: 0.25, min: 0.08, max: 0.44, about: 'Outward bow as the stalks uncurl.' },
    swell: { default: 0.2, min: 0.13, max: 0.29, about: 'Share of the reveal spent swelling the pod.' },
    pollen: { default: 16, min: 5, max: 32, about: 'Number of pollen grains released by the opening seam.' },
  },
  variants: {
    clover: { about: 'A squat green spray of letters for a small garden reward.', colors: ['#68cc50', '#14614c', '#e3ec67'], params: { height: 1.2, spread: 1.6, pod: 0.53 }, speed: 1.24 },
    orchid: { about: 'A tall violet flower opens slowly for a rare discovery.', colors: ['#e488ee', '#7335ab', '#ffbe65'], params: { height: 1.96, swell: 0.28, bend: 0.36, pollen: 26 } },
    bud: { about: 'A close fan with a plump seed case for compact labels.', scale: 0.8, params: { pod: 0.89, spread: 0.94, bend: 0.12 }, parts: { pollen: { off: true } } },
  },
  build(fx) {
    const { pod, height, spread, lettering, bend, swell, pollen } = fx.p as Record<'pod' | 'height' | 'spread' | 'lettering' | 'bend' | 'swell' | 'pollen', number>;
    const label = fx.label.trim() || 'BLOOM';
    const glyphs = Array.from(label);
    // Keep long messages intact by sharing each stem between adjacent letters.
    const n = Math.min(9, glyphs.length);
    const span = spread * Math.min(1, (n - 1) / 4 + 0.18);
    const spacing = n === 1 ? 1 : 2 * span / (n - 1);
    const cap = Math.min(lettering * 1.2, spacing * 1.04 / Math.ceil(glyphs.length / n));
    const seed = fx.rand.range(-0.11, 0.11);
    const close = (u: number) => 1 - grow(u, 0.78, 0.955);
    const open = (u: number) => grow(u, swell - 0.025, swell + 0.145) * close(u);
    const finish = (u: number) => 1 - grow(u, 0.88, 0.955);
    const bulb = (u: number) => pod * (0.15 + 0.85 * grow(u, 0, swell)) * (1 - grow(u, 0.855, 0.955));

    // A short neck under the pod, then the fan growing from its centre.
    fx.ribbon({ alpha: finish, name: 'pod', width: u => 0.19 * bulb(u), color: ['secondary', 'primary'], taper: s => 0.2 + s,
      path: (s, u) => [bulb(u) * (seed + 0.07) * Math.sin(Math.PI * s), bulb(u) * (0.92 * s - 0.98), bulb(u) * 0.05 * Math.sin(Math.PI * s)] });
    const groups = Array.from({ length: n }, (_, i) =>
      glyphs.slice(Math.floor(i * glyphs.length / n), Math.floor((i + 1) * glyphs.length / n)).join(''));
    groups.forEach((text, i) => {
      if (!text.trim()) return;
      const f = n === 1 ? 0 : i * 2 / (n - 1) - 1;
      const side = f === 0 ? fx.rand.sign() : Math.sign(f);
      const bow = fx.rand.range(0.78, 1.18) * bend;
      const zSign = f === 0 ? 1 : (i % 2 === 0 ? -1 : 1);
      const zBow = zSign * (0.34 + 0.72 * bow) * (f === 0 ? 1.1 : 0.95);
      const start = swell + 0.052 * Math.abs(f) + fx.rand.range(0, 0.021);
      const shoot = (u: number) => grow(u, start, start + 0.265) * close(u);
      const flower = (u: number) => grow(u, start + 0.126, start + 0.274) * (1 - grow(u, 0.76, 0.86));
      // Bow each stalk in depth while landing cleanly at z = 0 beneath its upright letter.
      const stem = (s: number, u: number): [number, number, number] => {
        const g = shoot(u);
        const curl = Math.sin(s * Math.PI);
        const x = f * span * s + side * bow * curl * (0.25 + Math.abs(f)) + seed * curl;
        const y = height * s * (1 - 0.21 * f * f) - (1 - g) * s ** 3 * 0.52;
        const z = zBow * curl * (0.65 + 0.35 * (1 - Math.abs(f)));
        return [g * x, g * y - 0.46 * bulb(u) * (1 - g * s), g * z];
      };
      fx.ribbon({ alpha: finish, name: 'stalks', path: stem, width: u => 0.112 * shoot(u), taper: s => 1.28 - 0.7 * s,
        segments: 16, color: ['secondary', 'primary', 'accent'] });
      for (const turn of [-1, 1]) {
        fx.ribbon({ alpha: finish, name: 'leaves', color: turn === side ? 'accent' : 'primary', taper: leaf, segments: 10,
          width: u => 0.128 * flower(u), path: (s, u) => {
            const [x, y, z] = stem(turn === side ? 0.64 : 0.79, u);
            const r = Math.min(0.24, spacing * 0.36) * flower(u);
            return [x + turn * r * s, y + r * (1.5 * s - 0.85 * s * s), z + turn * r * 0.85 * s];
          } });
      }
      fx.text({ name: 'letters', text, color: 'core', size: u => cap * flower(u),
        pos: u => {
          const [x, y] = stem(1, u);
          return [x, y + cap * flower(u) * 0.39];
        }, rot: u => -f * (1 - shoot(u)) * 0.7 });
    });

    // Four calyx valves hinge at the foot and peel open radially in 3D from the swelling seed pod.
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const valve = (s: number, u: number, seam = 0): [number, number, number] => {
        const a = open(u);
        const r = bulb(u);
        const flare = 0.26 * Math.sin(Math.PI * s) + a * s * 1.04 + seam;
        return [
          r * (dx * flare + seed * s),
          r * (-0.48 + (1.36 - 0.86 * a) * s - 0.17 * a * Math.sin(Math.PI * s)),
          r * (dz * flare),
        ];
      };
      fx.ribbon({ alpha: finish, name: 'pod', path: (s, u) => valve(s, u, 0), width: u => bulb(u) * (0.64 - 0.26 * open(u)),
        taper: leaf, color: ['secondary', 'primary', 'accent'], segments: 22 });
      fx.ribbon({ alpha: finish, name: 'seams', path: (s, u) => valve(0.11 + 0.83 * s, u, 0.045), width: u => 0.066 * bulb(u),
        color: ['primary', 'core', 'accent'], taper: leaf, segments: 16 });
    }
    fx.sprites({ name: 'pollen', at: swell * fx.duration, emit: 0.16, count: pollen * fx.intensity,
      from: { shape: 'disc', r: pod * 0.29, at: [0, pod * 0.32] },
      depthOffset: p => (p.r[3] - 0.5) * (0.45 + 1.45 * p.u) * pod,
      sprite: 'mote', life: [0.44, 0.92],
      dir: Math.PI / 2, spread: 2.65, speed: [1.6, 3.6], gravity: 3.3, drag: 1.52,
      size: [0.035, 0.074], sizeOver: fall(0.34), color: ['core', 'accent', 'primary'], glow: 0.65 });
    fx.sound('hit', { at: swell * fx.duration, volume: 0.24, pitch: 1.45 });
  },
});
