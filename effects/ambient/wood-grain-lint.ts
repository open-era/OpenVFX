import { defineEffect } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.wood-grain-lint',
  title: 'Wispy lint along wood grain',
  category: 'ambient',
  use: 'Place across rough timber when a cloth brushes past and leaves threads caught in the grain.',
  find: {
    en: ['wispy lint along wood grain', 'fluff snagged on timber', 'loose fibers on wood', 'wood fuzz', 'frayed threads on a plank'],
    zh: ['木纹上的绒毛', '木板上的细丝', '木头挂住的棉絮', '木纤维'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.8,
  extent: 2.35,
  extentMax: 3.15,
  kind: 'strips',
  objects: ['grain', 'knot'],
  params: {
    span: { default: 2.12, min: 1.4, max: 2.85, about: 'Half the length of the brushed patch of timber.' },
    spread: { default: 0.54, min: 0.32, max: 0.78, about: 'Distance from the middle to the outer grain lines.' },
    count: { default: 9, min: 5, max: 14, about: 'Number of little snags left by the cloth.' },
    length: { default: 0.74, min: 0.26, max: 1.08, about: 'Length of the free ends of the fibers.' },
    curl: { default: 0.22, min: 0.065, max: 0.38, about: 'Height of a loop where a thread curls away from the wood.' },
    width: { default: 0.085, min: 0.04, max: 0.125, about: 'Thickness of the tufts at the points where they catch.' },
    sweep: { default: 0.52, min: 0.18, max: 0.85, about: 'Time in seconds for the brush to cross the patch.' },
  },
  variants: {
    tinySparks: {
      about: 'Tiny bright sparks skip along the wood when a tool scrapes it.',
      colors: ['#d37b39', '#a04e26', '#ffb42d', '#fff9bf'],
      speed: 1.65, params: { count: 14, length: 0.26, curl: 0.065, width: 0.075, sweep: 0.38 },
      parts: { fibers: { off: true }, flecks: { glow: 1 } },
    },
    wool: {
      about: 'Dense pale wool curls stick to a wide strip of rough oak.',
      colors: ['#b67f50', '#805134', '#f0dab5', '#fff6db'],
      params: { count: 13, width: 0.073, curl: 0.36, spread: 0.74, length: 0.58 },
    },
    silk: {
      about: 'A few long silvery threads trail across dark polished wood in slow motion.',
      colors: ['#a085a9', '#75588b', '#629bc4', '#ebf8ff'],
      params: { count: 5, width: 0.043, length: 1.08, spread: 0.35, sweep: 0.8 }, speed: 0.8,
    },
    shavingsOnWool: {
      about: 'Short warm wood shavings catch all over a wide strip of pale fuzzy wool.',
      colors: ['#e8dcc6', '#cfc1a8', '#b9824a', '#e8c58f'],
      params: { count: 14, width: 0.1, curl: 0.13, spread: 0.74, length: 0.45, sweep: 0.46 },
      parts: { grain: { size: 1.6 }, knot: { size: 1.5 } },
      glow: 0.55,
    },
  },
  build(fx) {
    const { span, spread, count, length, curl, width, sweep } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const tau = Math.PI * 2;
    const knot = -0.22 + fx.rand.range(0, 1) * 0.28;
    const phase = fx.rand.range(0, 1) * tau;
    const weight = fx.look.theme.pixel > 0 ? 1.5 : 1;
    const fleckWidth = width + (fx.look.theme.pixel > 0 ? 0.018 : 0);
    // Keep a continuous thread through each bend, even for fine silk.
    const strand = 0.072 + width * 1.08;
    const peak = (s: number) => Math.sin(Math.PI * s);
    const grow = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
    const envelope = (u: number) => grow(u * 4) * grow((1 - u) * 2.5);
    // In space the brushed timber is a rounded horizontal beam facing the viewer: the grain rows bow
    // toward the camera at mid-height and recede toward the top and bottom edges (z is depth toward the
    // viewer), with a shallow raised relief along the grain. Snagged threads leave that surface in pairs,
    // one branch curling toward the viewer and its shorter companion back across the beam, while flecks
    // skim just above it. The x/y curves stay the same, so the 2D projection is unchanged and the 0° and
    // 45° views see the beam turn and the threads separate in depth.
    const back = (y: number) => -0.95 * y * y;
    // The beam also bows gently along its length, receding toward both ends.
    const bow = (xn: number) => -0.16 * xn * xn;
    const surface = (xn: number, y: number) => back(y) + bow(xn);
    const relief = (x: number, row: number) => 0.03 * Math.sin(5.5 * x + row * 2.1 + phase);
    // Split the tree rings around one small eye. Snags use the very same surface.
    const grain = (x: number, row: number) => {
      const d = (x - knot) * 4.4;
      const bend = 0.48 * Math.sign(row) * (1 - Math.abs(row) * 0.8) * Math.exp(-d * d);
      return spread * (row + bend + 0.09 * Math.sin(5 * x + phase + row) + 0.045 * Math.sin(11 * x + row * 3));
    };
    for (let i = 0; i < 8; i++) {
      const row = (i - 3.5) / 3.5;
      const start = -1 + fx.rand.range(0, 1) * 0.18;
      const end = 1 - fx.rand.range(0, 1) * 0.18;
      const thick = (i % 3 === 0 ? 0.135 : 0.078) * Math.sqrt(weight);
      fx.ribbon({
        name: 'grain', dur: 1.76, segments: 16,
        path(s) {
          const x = start + (end - start) * s;
          const y = grain(x, row);
          return [span * x * k, y * k, k * (surface(x, y) + 0.014 + relief(x, row))];
        },
        head: u => grow(u * 1.76 / (sweep + 0.24)), tail: u => grow((u - 0.72) / 0.28),
        width: u => thick * k * envelope(u), taper: s => peak(s) * (0.76 + 0.24 * Math.cos(18 * s + i)),
        color: i % 3 === 1 ? 'primary' : 'secondary', glow: 0,
      });
    }
    for (let i = 0; i < 2; i++) {
      const radius = i === 0 ? 0.17 : 0.085;
      fx.ribbon({
        name: 'knot', dur: 1.62, segments: 16,
        path(s) {
          const a = tau * s + i * 1.4;
          const x = knot + radius * Math.cos(a);
          const y = grain(x, 0) + radius * spread * 1.85 * Math.sin(a);
          return [span * x * k, y * k, k * (surface(x, y) + 0.024 + relief(x, 0))];
        },
        head: u => grow((u * 1.62 - sweep * 0.28) / 0.32), tail: u => grow((u - 0.8) * 5),
        width: u => 0.058 * k * weight * envelope(u), taper: s => 0.45 + 0.55 * peak(s),
        color: i === 0 ? ['primary', 'accent', 'primary'] : 'secondary', glow: 0,
      });
    }
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const pos = (i + fx.rand.range(0, 1) * 0.7) / n;
      const x = -0.85 + 1.42 * pos;
      const row = ((i * 3) % 8 - 3.5) / 3.5;
      const y = grain(x, row);
      const dir = fx.rand.range(0, 1) > 0.28 ? 1 : -1;
      const bend = dir * curl * (0.65 + 0.55 * fx.rand.range(0, 1));
      const reach = length * (0.56 + fx.rand.range(0, 1) * 0.52);
      const angle = fx.rand.range(0, 1) * tau;
      const at = 0.08 + sweep * pos;
      const dur = (1.66 - at) * (0.78 + fx.rand.range(0, 1) * 0.22);
      for (let j = 0; j < 2; j++) {
        const len = reach * (1 - j * (0.38 + 0.16 * Math.sin(angle)));
        const lift = (j ? -0.52 - 0.18 * Math.cos(angle) : 1) * (bend * 1.22 + dir * strand * 0.48);
        fx.ribbon({
          name: 'fibers', at, dur, segments: j ? 7 : 9,
          path(s, u) {
            // Leave the root together, bow apart and turn back into a loose hook at the tip.
            const sway = Math.sin(tau * u + angle + j);
            const arch = Math.sin(s * (3.45 + 0.48 * sway + 0.35 * j));
            const run = s * (1.2 - 0.24 * s ** 3) + 0.08 * peak(s) * Math.cos(angle);
            const yy = y + lift * (arch + s * (0.28 + 0.32 * Math.sin(angle + j) + 0.18 * sway));
            // The long branch curls toward the viewer; the short companion folds back across the grain.
            const out = (j ? -0.56 : 1) * Math.abs(lift) * (0.64 * peak(s) + 0.7 * s);
            return [k * (span * x + len * run), k * yy, k * (surface(x + (len * run) / span, y) + 0.012 + relief(x, row) + out)];
          },
          width: u => k * strand * envelope(u) * (1 - j * 0.22),
          taper: s => Math.sqrt(1 - s ** 3) * (1.12 - 0.32 * s),
          head: u => grow(3.6 * u), tail: u => grow((u - 0.7) / 0.3),
          color: j ? 'accent' : ['accent', 'accent', 'core'], glow: 0.16,
        });
      }
      for (let j = 0; j < 2; j++) {
        fx.ribbon({
          name: 'flecks', at: at + 0.07 + j * 0.18, dur: 0.44, segments: 2,
          path(s, u) {
            const t = grow(u) * (0.32 + j * 0.16);
            const streak = s * (0.105 + 0.13 * reach);
            return [k * (span * x + t * reach + streak),
              k * (y + (bend * t + dir * streak * 0.27) * (1.6 - j * 2.5)),
              k * (surface(x + (t * reach + streak) / span, y) + 0.02 + relief(x, row) + 0.17 * t + 0.05 * peak(s))];
          },
          width: u => k * fleckWidth * 1.65 * peak(u), taper: peak,
          head: 1, tail: 0, color: ['accent', 'core', 'core'], glow: 0.72,
        });
      }
    }
    fx.sound('whoosh', { volume: 0.13 });
  },
});
