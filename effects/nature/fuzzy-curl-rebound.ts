import { defineEffect, ease } from '../../core/index.ts';
import { fleeceCurl } from '../../shapes/fleece-curl.ts';

export default defineEffect({
  id: 'nature.fuzzy-curl-rebound',
  title: 'Bouncing fuzzy curls',
  category: 'nature',
  use: 'Place at the roots of a tuft of fleece when a squeeze releases and the matted curls spring back.',
  find: {
    en: ['bouncing fuzzy curls springing back', 'woolly ringlets', 'springy fleece', 'curly fur bounce', 'fluffy hair recoil'],
    zh: ['毛茸茸的卷毛回弹', '蓬松卷发弹跳', '羊毛卷回弹', '绒毛复原'],
  },
  events: ['hit.light', 'land'],
  timing: 'once', duration: 1.25,
  center: [0, 1.02], extent: 2.05, extentMax: 2.85,
  kind: 'strips', objects: [],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of separate locks in the tuft.' },
    spread: { default: 1.24, min: 0.98, max: 1.6, about: 'Distance from the middle to the outside curls.' },
    radius: { default: 0.8, min: 0.62, max: 0.94, about: 'Size of each coiled tip.' },
    height: { default: 1.18, min: 0.96, max: 1.45, about: 'Resting height of the tallest lock.' },
    turns: { default: 1.44, min: 1.08, max: 1.74, about: 'Winding from the outside of each curl to its heart.' },
    thickness: { default: 0.15, min: 0.115, max: 0.18, about: 'Thickness of the wool around each spiral.' },
    fuzz: { default: 0.095, min: 0.035, max: 0.15, about: 'Length of the loose fibers along the nap.' },
    bounce: { default: 0.65, min: 0.32, max: 0.8, about: 'Depth of the squeeze and height of the rebound.' },
    frequency: { default: 3.2, min: 2.2, max: 4.2, about: 'Spring oscillations per play before damping.' },
  },
  variants: {
    lamb: { about: 'A thick cap of short, densely curled fleece for a lamb.', params: { count: 5, height: 0.98, radius: 0.64, turns: 1.65, spread: 1.55 }, colors: ['#ffe3ba', '#b37767', '#fff7e5'] },
    pigtails: { about: 'Two big loose ringlets bob slowly on either side of a landing.', params: { count: 2, spread: 1, turns: 1.1, frequency: 2.3, radius: 0.94 }, speed: 0.85 },
    frizz: { about: 'Long flyaways bristle on a quick, exaggerated recoil.', params: { fuzz: 0.15, bounce: 0.8, frequency: 4, thickness: 0.12 }, speed: 1.22, hue: 85 },
    woolBlock: { about: 'A dense, low row of thick fused curls squeezes flat and springs back as one wool block.', params: { count: 5, spread: 0.98, radius: 0.94, height: 0.96, turns: 1.74, thickness: 0.18, fuzz: 0.035, bounce: 0.8, frequency: 2.2 }, colors: ['#ece5d4', '#8a7b63', '#fffdf5'], stretch: [1.08, 0.88] },
  },
  build(fx) {
    const { count, spread, radius, height, turns, thickness, fuzz, bounce, frequency } = fx.p as
      Record<'count' | 'spread' | 'radius' | 'height' | 'turns' | 'thickness' | 'fuzz' | 'bounce' | 'frequency', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    for (let i = 0; i < n; i++) {
      const side = 2 * i / (n - 1) - 1;
      const hand = side === 0 ? (fx.rand.next() < 0.5 ? -1 : 1) : Math.sign(side);
      const grain = fx.rand.next() * 13;
      const r = radius * k * (0.94 + fx.rand.next() * 0.1) * Math.min(1, Math.sqrt(3 / n));
      const h = height * k * (1 - 0.29 * Math.abs(side) + 0.09 * fx.rand.next());
      const delay = Math.abs(side) * 0.052 + 0.023 * fx.rand.next();
      const start = (u: number) => Math.max(0, u - delay);
      const show = (u: number) => ease.out(Math.min(1, u * 14)) * ease.smooth(Math.min(1, Math.max(0, (0.95 - u + delay * 0.4) / 0.23)));
      const recoil = (u: number) => {
        const t = Math.max(0, start(u) - 0.085);
        return calm ? -0.2 * bounce * Math.exp(-7 * t) : -bounce * Math.cos(6.2831853 * frequency * t) * Math.exp(-4.7 * t);
      };
      const cx = (u: number) => side * spread * k * (1 - recoil(u) * 0.13) * show(u);
      const cy = (u: number) => h * (1 + recoil(u)) * show(u);
      const depthFan = ((1 - Math.abs(side) * 1.45) * 0.44 + (i % 2 ? -0.14 : 0.14)) * k;
      const cz = (u: number) => (depthFan + recoil(u) * 0.26 * hand * k) * show(u);
      const rx = (u: number) => r * show(u) * (1 - 0.22 * recoil(u));
      const ry = (u: number) => r * show(u) * (1 + 0.55 * recoil(u));
      const wind = (u: number) => turns - 0.25 * recoil(u) + 0.11 * Math.sin(grain + i);
      const root = side * 0.54;
      const alpha = (u: number) => ease.smooth(Math.max(0, Math.min(1, (0.95 - u) / 0.09)));
      const width = (u: number) => 2 * thickness * rx(u);
      const stem = (s: number, u: number): [number, number, number] => [
        cx(u) * ease.out(s) + root * k * show(u) * (1 - s) ** 2 - hand * rx(u) * (0.71 * ease.smooth(s) + 0.09 * Math.sin(6 * s) * (1 - s)),
        cy(u) * s + ry(u) * Math.min(0, recoil(u)) * 0.34 * Math.sin(Math.PI * s),
        depthFan * 0.42 * show(u) * (1 - ease.smooth(s)) + cz(u) * ease.smooth(s),
      ];
      fx.ribbon({ name: 'roots', segments: 12, path: stem, width, head: 1, tail: 0, alpha,
        color: ['secondary', 'secondary', 'primary'], taper: s => 0.58 + 0.42 * ease.out(s), glow: 0 });
      for (const edge of [-1, 1]) {
        fx.ribbon({ name: 'flyaways', segments: 16, head: 1, tail: 0, alpha, width: u => width(u) * 0.21,
          color: ['secondary', 'accent', 'primary'], taper: s => 4 * s * (1 - s), glow: 0,
          path: (s, u) => {
            const [x, y, z] = stem(s, u);
            return [
              x + edge * rx(u) * (thickness * 0.92 + fuzz * 0.62 * Math.sin(15 * s + grain)),
              y,
              z + edge * hand * rx(u) * (0.14 + fuzz * 0.48 * Math.sin(11 * s + grain)),
            ];
          },
        });
      }
      // 3D corkscrew volume coils trailing behind the crisp spiral face so locks turn cleanly in space.
      const coilPath = (zShift: number, zSpan: number) => (s: number, u: number): [number, number, number] => {
        const angle = s * 6.2831853 * wind(u);
        const d = 0.71 - 0.615 * s;
        return [
          cx(u) - hand * rx(u) * d * Math.cos(angle),
          cy(u) + ry(u) * d * Math.sin(angle),
          cz(u) + rx(u) * (zShift + zSpan * (s - 0.5)) * hand,
        ];
      };
      if (n <= 3) {
        fx.ribbon({ name: 'ringlets', segments: 14, head: 1, tail: 0, alpha, width: u => width(u) * 0.84,
          color: 'secondary', taper: s => 1 - 0.36 * ease.smooth(Math.max(0, (s - 0.44) / 0.56)), glow: 0,
          path: coilPath(-0.32, 0.58) });
      }
      fx.ribbon({ name: 'ringlets', segments: n > 3 ? 10 : 18, head: 1, tail: 0, alpha, width: u => width(u) * 0.76,
        color: ['primary', 'primary', 'accent'], taper: s => 1 - 0.36 * ease.smooth(Math.max(0, (s - 0.44) / 0.56)), glow: 0,
        path: coilPath(-0.14, 0.52) });
      fx.shape(fleeceCurl, {
        name: 'ringlets', pos: u => [cx(u), cy(u), cz(u)], facing: 'upright', size: [rx, ry],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { hand, turns: wind, grain, thickness, fuzz },
      });
      // Stray fibers lift off the outer winding; they follow its squash rather than drifting away.
      for (let j = 0; j < 9; j++) {
        const a = (j + fx.rand.next()) * 0.61;
        const reach = fuzz * (1.3 + 1.25 * fx.rand.next());
        fx.ribbon({ name: 'flyaways', segments: 5, head: 1, tail: 0, alpha, width: u => rx(u) * (0.022 + fuzz * 0.2),
          taper: s => 1 - s * s, color: j % 3 ? 'accent' : 'primary', glow: 0,
          path: (s, u) => {
            const angle = a + 0.34 * s;
            const arc = 6.2831853 * wind(u);
            const d = 0.71 - 0.615 * angle / arc + thickness * 0.72 + reach * Math.sin(2.3 * s);
            return [
              cx(u) - hand * rx(u) * d * Math.cos(angle),
              cy(u) + ry(u) * d * Math.sin(angle),
              cz(u) + hand * rx(u) * (0.48 * (angle / arc - 0.5) + 0.24 * Math.sin(2.3 * s + j)),
            ];
          },
        });
      }
    }
    fx.sound('hit', { at: 0.06, pitch: 0.84, volume: 0.14 });
    fx.sound('pop', { at: fx.duration * (0.085 + 0.35 / frequency), pitch: 1.43, volume: 0.23 });
  },
});
