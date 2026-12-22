import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { resinPool } from '../../shapes/resin-pool.ts';

export default defineEffect({
  id: 'lightning.resin-arcs',
  title: 'Electric arcs on resin',
  category: 'lightning',
  use: 'Centre on a patch of resin when a discharge branches across its glossy surface.',
  find: {
    en: ['glowing electric arcs on resin', 'epoxy surface discharge', 'lightning veins in amber', 'electrified sap', 'static tracking across resin'],
    zh: ['树脂表面发光电弧', '环氧树脂放电', '琥珀闪电纹', '带电树液', '沿面放电'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.1, elemental: true,
  extent: 2.05, extentMax: 2.65,
  kind: 'branch', objects: ['resin'],
  params: {
    radius: { default: 1.92, min: 1.2, max: 2.52, about: 'Half size of the pour and its discharge.' },
    depth: { default: 0.15, min: 0.05, max: 0.32, about: 'Height of the curved resin lip.' },
    gloss: { default: 0.84, min: 0.24, max: 1.3, about: 'Strength of reflections along the rim and air bubbles.' },
    forks: { default: 5, min: 2, max: 7, about: 'Number of side channels splitting from the main bolt.' },
    width: { default: 0.048, min: 0.028, max: 0.078, about: 'Thickness of the conducting path relative to the pour.' },
    kink: { default: 0.105, min: 0.05, max: 0.16, about: 'Amplitude of angular bends in the current.' },
    travel: { default: 0.29, min: 0.15, max: 0.44, about: 'Seconds for current to reach the far edge.' },
    sparks: { default: 9, min: 3, max: 18, about: 'Number of sparks ejected as the current crosses the centre.' },
  },
  variants: {
    amber: { about: 'A slow golden discharge crossing a thick drop of sap.', colors: ['#ffab24', '#86331a', '#ffda53', '#fff9cc'], params: { depth: 0.31, travel: 0.42, forks: 3 } },
    hairline: { about: 'Fine violet branches lace a thin coat of epoxy.', colors: ['#9952ef', '#422897', '#ed80ff', '#fff4fe'], params: { depth: 0.06, width: 0.03, forks: 7, sparks: 4 } },
    overload: { about: 'A fast heavy surge throws sparks from a broad pool.', params: { radius: 2.35, kink: 0.15, travel: 0.17, width: 0.072, sparks: 18 }, speed: 1.18 },
    reconnect: {
      about: 'A white-hot arc snaps back across the resin and gathers into a single sparking point in a flash.',
      colors: ['#35e6ff', '#0c3b6e', '#c8f8ff', '#ffffff'], reverse: true, speed: 1.35, glow: 1.5,
      parts: { sparks: { size: 1.6, glow: 1.3, colors: ['#fff3b0', '#ffd24a', '#ffffff'] } },
      params: { forks: 2, width: 0.078, kink: 0.06, travel: 0.15, sparks: 18 },
    },
    backflow: {
      about: 'Yellow currents run backward along fine branching veins and draw together toward the centre.',
      colors: ['#ffdf00', '#6b4a00', '#ffe64a', '#fff7a0'], reverse: true, speed: 1.2, glow: 1.1,
      parts: { resin: { colors: ['#c47c00', '#3f2800', '#e8a81a'] } },
      params: { forks: 7, width: 0.048, kink: 0.12, travel: 0.24, sparks: 14 },
    },
  },
  build(fx) {
    const { radius, depth, gloss, forks, width, kink, travel, sparks } = fx.p;
    const r = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const body = keys([0, 0.08], [0.07, 0.9], [0.13, 1], [0.69, 1], [0.81, 0.84], [0.94, 0]);
    const trace = keys([0, 0], [0.09, 1], [0.33, 0.78], [0.46, 1], [0.66, 0.65], [0.78, 0]);
    fx.shape(resinPool, {
      name: 'resin', dur: 1.1, size: u => r * body(u), color: 'secondary', color2: 'primary', color3: 'accent',
      p: { depth, gloss, charge: trace },
    });
    // Interpolate the same angular spine for the forks and their parent so the
    // junctions stay put even as the advancing tip reveals new segments.
    const spine = (s: number, u: number) => {
      const t = s * 16;
      const i = Math.floor(t);
      const bend = (j: number) => Math.sin(j * 2.36 + 0.38 * Math.sin(u * 18 + j)) + 0.42 * Math.sin(j * 4.9);
      return 0.24 * (s - 0.5) + kink * ((1 - t + i) * bend(i) + (t - i) * bend(i + 1)) * Math.sin(Math.PI * s) * Math.min(1, Math.abs(t - 8));
    };
    const count = Math.round(forks);
    for (let n = 0; n <= count; n++) {
      const main = n === 0;
      const start = main ? 0 : Math.round((0.1 + 0.72 * (n - 0.5) / count) * 16) / 16;
      const sign = n % 2 ? 1 : -1;
      const path = (s: number, u: number): [number, number] => {
        const scale = r * body(u);
        const x = 1.48 * ((main ? s : start) - 0.5);
        const y = spine(main ? s : start, u);
        if (main) return [scale * x, scale * y];
        const reach = 0.32 + 0.074 * Math.sin(n * 7.8);
        const zig = kink * 0.52 * Math.sin(s * 17 + n) * Math.sin(Math.PI * s);
        return [scale * (x + s * (0.11 + 0.13 * Math.cos(n * 3.3)) + zig), scale * (y * (1 - s) + sign * reach * s)];
      };
      const head = (u: number) => {
        const advance = ((u * 1.1 - 0.072) / travel - start) * (main ? 1 : 3.2);
        const retreat = main ? 1 : (0.52 + start * 0.2 - u) * 9;
        return Math.max(0, Math.min(1, advance, retreat));
      };
      const tail = (u: number) => main ? Math.min(1, Math.max(0, (u - 0.52) * 4.9)) : 0;
      const taper = (s: number) => main ? 0.87 + 0.13 * Math.cos(s * 19) : 0.62 - 0.47 * s;
      const line = { path, head, tail, taper, dur: 1.1, segments: main ? 32 : 10 };
      const weight = (u: number) => r * width * trace(u) * 1.32;
      fx.ribbon({ ...line, name: 'corona', width: u => weight(u) * (flat ? 1.8 : 3.6), color: 'accent', alpha: flat ? 1 : 0.51, glow: 0.55 });
      fx.ribbon({ ...line, name: main ? 'arc' : 'forks', width: weight, color: ['primary', 'core', 'core', 'core', 'primary'], glow: 0.08 });
    }
    fx.sprites({
      name: 'sparks', at: 0.072 + travel * 0.5, sprite: 'spark', count: sparks * fx.intensity,
      dir: 1.3, spread: 2.25,
      speed: [0.85 * r, 1.9 * r], drag: 6, gravity: 5, life: [0.16, 0.38],
      size: [0.024 * r, 0.044 * r], aspect: [1.45, 3.2], sizeOver: fall(0.12, ease.out),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
    fx.feel({ shake: 0.07 });
    fx.sound('zap', { at: 0.072 });
  },
});
