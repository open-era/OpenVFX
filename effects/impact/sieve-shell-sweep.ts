import { defineEffect, ease } from '../../core/index.ts';
import { beachScallop, beachSieve, sieveGrip, sieveRimSolid, sieveGripSolid, sieveWirePath, WIRE_RADIUS, WIRE_SAG } from '../../shapes/sieve-shell-sweep.ts';

function phase(t: number, start: number, span: number): number {
  return Math.max(0, Math.min(1, (t - start) / span));
}

export default defineEffect({
  id: 'impact.sieve-shell-sweep', title: 'Sieve pushing shells aside', category: 'impact',
  use: 'Place at the middle of a beach sifting stroke and aim along the path to clear loose shells from the sand.',
  find: {
    en: ['sieve pushing light shells aside', 'beach sifting', 'strainer sweeping seashells', 'sand sieve', 'scallop shells sliding apart'],
    zh: ['筛子推开轻巧的贝壳', '沙滩筛沙', '筛网拨开贝壳', '扇贝滑开'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.4, extent: 2.85, extentMax: 3.6,
  kind: 'sweep', objects: ['sieve'],
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Number of loose shells in the path.' },
    radius: { default: 0.91, min: 0.72, max: 1.08, about: 'Radius of the round sieve in units.' },
    shellSize: { default: 0.32, min: 0.23, max: 0.42, about: 'Half size of each fluted shell before natural variation.' },
    cells: { default: 3.6, min: 2.2, max: 5.2, about: 'Number of wire crossings per radius of the sieve.' },
    spread: { default: 0.56, min: 0.22, max: 0.98, about: 'Extra distance a loose shell slides beyond the rim.' },
    roll: { default: 1.7, min: 0.35, max: 3.3, about: 'Turn of each shell in radians as it slips off the rim.' },
    stroke: { default: 0.51, min: 0.4, max: 0.59, about: 'Fraction of the play spent pushing the sieve forward.' },
    grains: { default: 5, min: 2, max: 9, about: 'How many grains scatter at each point of contact.' },
  },
  variants: {
    tideLine: { about: 'A dense run of small shells parts around a coarse beach sieve.', params: { count: 10, cells: 2.3, shellSize: 0.24, spread: 0.92 }, colors: ['#56c7c8', '#305384', '#ff9975', '#fff0c1'] },
    collectors: { about: 'A slow, fine screen separates four large specimen shells.', params: { count: 4, cells: 4.8, shellSize: 0.41, stroke: 0.58, roll: 0.6 }, speed: 0.83 },
    brisk: { about: 'A quick narrow scoop spins shells well clear and throws up more sand.', params: { radius: 0.74, roll: 3, stroke: 0.4, spread: 0.95, grains: 9 }, speed: 1.15 },
  },
  build(fx) {
    const { count, radius, shellSize, cells, spread, roll, stroke, grains } = fx.p as Record<
      'count' | 'radius' | 'shellSize' | 'cells' | 'spread' | 'roll' | 'stroke' | 'grains', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const travel = calm ? 1.42 : 2.32;
    const start = -0.43 * travel;
    const sweep = (u: number) => ease.smooth(phase(u, 0.09, stroke));
    const center = (u: number) => k * (start + travel * sweep(u));
    const open = (u: number) => ease.outCubic(phase(u, 0, 0.13)) * (1 - ease.smooth(phase(u, 0.69, 0.2)));
    const r = k * radius;
    // The sieve pan is a solid prop standing on the sand: a rolled rim mesh around a bowed
    // screen ribbon, with a solid grip and hang loop beside it; the drawn shapes stay as flat fallbacks.
    const pan = (u: number) => r * open(u) / 0.914;
    fx.mesh({
      name: 'sieve', dur: fx.duration, geometry: sieveRimSolid(),
      radius: u => center(u), size: pan,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.18,
      fallback: { shape: beachSieve, spec: {
        dur: fx.duration, pos: u => [center(u), 0], size: pan,
        color: 'primary', color2: 'secondary', color3: 'core', p: { cells },
      } },
    });
    fx.mesh({
      name: 'sieve', dur: fx.duration, geometry: sieveGripSolid(),
      radius: u => center(u) - 1.38 * r * open(u), size: u => 0.59 * r * open(u),
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.5, emissive: 0.18,
      fallback: { shape: sieveGrip, spec: {
        dur: fx.duration, pos: u => [center(u) - 1.38 * r * open(u), 0],
        size: [u => 0.59 * r * open(u), u => 0.215 * r * open(u)],
        color: 'secondary', color2: 'primary', color3: 'core',
      } },
    });
    const wire = sieveWirePath(cells);
    const wireLast = Math.max(1, wire.length - 1);
    fx.ribbon({
      name: 'sieve', dur: fx.duration, segments: wireLast,
      path: (s, u) => {
        const at = Math.min(wireLast, Math.max(0, s * wireLast));
        const i = Math.floor(at), j = Math.min(wireLast, i + 1), f = at - i;
        const a = wire[i]!, c = wire[j]!;
        const x = a.x + (c.x - a.x) * f, y = a.y + (c.y - a.y) * f, rr = a.r + (c.r - a.r) * f;
        const sc = pan(u);
        return [center(u) + x * sc, (0.914 + y) * sc, -WIRE_SAG * sc * (1 - (rr / WIRE_RADIUS) ** 2)];
      },
      width: u => 0.062 * pan(u), alpha: u => open(u),
      color: 'secondary', glow: 0.3, taper: () => 1,
    });

    // Stagger contact along the advancing semicircle. Each shell starts on the sand,
    // rides the first part of the curve, then coasts sideways as the rim passes.
    const n = Math.round(count);
    const contacts: { x: number; y: number; side: number; size: number; contact: number }[] = [];
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const lane = (i + 0.35 + fx.rand.next() * 0.3) / n;
      const contact = 0.09 + stroke * (0.11 + 0.7 * lane);
      const size = shellSize * k * (0.82 + 0.31 * fx.rand.next()) * (1 - 0.055 * Math.max(0, n - 7));
      const reach = r + size * 0.76;
      const angle = 0.24 + (i % 4 < 2 ? 0.33 : 0) + 0.18 * fx.rand.next();
      const x = center(contact) + reach * Math.cos(angle);
      const y = reach * Math.sin(angle);
      const extra = k * spread * (0.55 + 0.55 * fx.rand.next()) * (calm ? 0.36 : 1);
      const tilt = (fx.rand.next() - 0.5) * 2.6;
      const spin = roll * (0.6 + 0.52 * fx.rand.next()) * (calm ? 0.16 : 1);
      const slide = (u: number) => ease.out(phase(u, contact, stroke * 0.44));
      const leave = 0.71 + 0.095 * lane;
      fx.shape(beachScallop, {
        name: 'shells', dur: fx.duration, space: 'ground',
        pos: u => {
          const p = slide(u);
          const coast = (0.1 + lane * 0.36) * extra;
          return [x + coast * p, side * (y + (reach + extra - y) * p), k * (0.014 + 0.05 * Math.sin(Math.PI * p))];
        },
        rot: u => tilt + side * spin * slide(u),
        size: u => 1.32 * size * ease.outCubic(phase(u, lane * 0.055, 0.1)) * (1 - ease.smooth(phase(u, leave, 0.16))),
        color: 'accent', color2: i % 3 === 0 ? 'primary' : 'secondary', color3: 'core',
        p: { ribs: 6 + Math.floor(fx.rand.next() * 3) },
      });
      contacts.push({ x, y, side, size, contact });
    }
    // Keep all the airborne grains together above the shells in one sprite batch.
    for (const { x, y, side, size, contact } of contacts) {
      fx.sprites({
        name: 'sand', sprite: 'mote', space: 'ground', at: contact * fx.duration, count: grains * fx.intensity,
        from: { shape: 'disc', r: size * 0.38, at: [x - size * 0.83, side * y] }, life: [0.2, 0.38],
        dir: side * 2.02, spread: 1.85, speed: [2.1 * k, 5.2 * k], drag: 4.5, gravity: 1.1,
        size: [0.05 * k, 0.094 * k], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'secondary'],
        depthOffset: p => k * (0.025 + 0.2 * Math.sin(Math.PI * Math.min(1, p.u * 1.1))),
      });
    }
    fx.sound('hit', { at: (0.09 + stroke * 0.16) * fx.duration, volume: 0.32 });
    fx.feel({ shake: 0.025 });
  },
});
